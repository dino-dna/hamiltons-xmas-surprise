'use strict';
const $ = (selector) => document.querySelector(selector);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const storageKey = 'christmas-quest-v1';
let completed = 0;
try { completed = Math.max(0, Math.min(3, Number(localStorage.getItem(storageKey)) || 0)); } catch {}
let stage = Math.min(completed, 2);
const panels = ['#crossword-panel', '#platform-panel', '#riddle-panel'];
const chapters = ['ONE', 'TWO', 'THREE'];
function save() { try { localStorage.setItem(storageKey, String(completed)); } catch {} }
function celebrate() {
  if (reducedMotion.matches) return;
  for (let i = 0; i < 65; i++) {
    const piece = document.createElement('i');
    piece.className = 'confetto';
    piece.style.cssText = `left:${Math.random()*100}%;background:${['#bb9556','#a44432','#43654d','#d9caaa'][i%4]};animation-delay:${Math.random()*.6}s;animation-duration:${2+Math.random()*2}s;`;
    $('#confetti').append(piece);
    setTimeout(() => piece.remove(), 5000);
  }
}
function showStage(next, focus = false) {
  stage = next;
  $('#reveal').hidden = true;
  $('#game-card').hidden = false;
  panels.forEach((p, i) => { $(p).hidden = i !== stage; });
  // The visible heading labels the game card, regardless of chapter.
  document.querySelectorAll('.panel h2').forEach((h, i) => { h.id = i === stage ? 'game-title' : `chapter-title-${i}`; });
  $('#chapter').textContent = `CHAPTER ${chapters[stage]} / THREE`;
  document.querySelectorAll('[data-stage]').forEach((button, i) => {
    button.disabled = i > completed;
    button.classList.toggle('active', i === stage);
    if (i === stage) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
    button.querySelector('.step-status').textContent = i < completed ? '✓' : i === stage ? '✦' : '⌑';
  });
  $('#chapter-complete').hidden = completed <= stage;
  if (completed > stage) completionCopy();
  if (focus) {
    $('#game-title').tabIndex = -1;
    $('#game-title').focus({preventScroll:true});
    $('#game-card').scrollIntoView({behavior: reducedMotion.matches ? 'instant' : 'smooth', block:'start'});
  }
  if (stage === 1) { lastTime = 0; draw(); }
}
function completionCopy() {
  $('#completion-title').textContent = ['A little word magic!', 'Adventure looks good on you.', 'The secret is yours.'][stage];
  $('#completion-copy').textContent = ['One step closer to your Christmas surprise.', 'Every Christmas star, safely home.', 'All that’s left is to unwrap it.'][stage];
  $('#next-stage').textContent = stage === 2 ? 'Unwrap my gift →' : 'Next chapter →';
}
function finish() {
  if (completed <= stage) { completed = stage + 1; save(); celebrate(); }
  showStage(stage);
}
function reveal() {
  $('#game-card').hidden = true;
  $('#reveal').hidden = false;
  celebrate();
  $('#reveal-title').tabIndex = -1;
  $('#reveal-title').focus({preventScroll:true});
  $('#reveal').scrollIntoView({behavior:reducedMotion.matches ? 'instant' : 'smooth',block:'start'});
}
document.querySelectorAll('[data-stage]').forEach(b => b.addEventListener('click', () => showStage(Number(b.dataset.stage), true)));
$('#next-stage').addEventListener('click', () => stage === 2 ? reveal() : showStage(stage + 1, true));
function resetAll() {
  if (!window.confirm('Start the three little challenges again?')) return;
  completed = 0; save();
  inputs.forEach(input => { input.value = ''; input.parentElement.classList.remove('correct'); });
  $('#riddle-answer').value = '';
  riddleHints = 0;
  $('#riddle-hint').textContent = 'A little hint?';
  document.querySelectorAll('.feedback').forEach(p => p.textContent = '');
  resetPlatform(); showStage(0, true);
}
$('#reset-progress').addEventListener('click', resetAll);
$('#play-again').addEventListener('click', resetAll);

// Nine connected entries. Shared squares use a single input.
function crosswordEntry(answer, row, column, down, number) {
  return {
    answer,
    cells: Array.from(answer, (_, i) => [row + (down ? i : 0), column + (down ? 0 : i)]),
    label: `${number} ${down ? 'down' : 'across'}`
  };
}
const words = {
  ember: crosswordEntry('EMBER', 0, 6, true, 1),
  lantern: crosswordEntry('LANTERN', 0, 9, true, 2),
  frost: crosswordEntry('FROST', 1, 4, true, 3),
  crown: crosswordEntry('CROWN', 2, 0, true, 4),
  ribbon: crosswordEntry('RIBBON', 2, 4, false, 5),
  sleigh: crosswordEntry('SLEIGH', 3, 2, true, 6),
  rule: crosswordEntry('RULE', 4, 6, false, 7),
  wreath: crosswordEntry('WREATH', 5, 0, false, 8),
  chime: crosswordEntry('CHIME', 8, 1, false, 9)
};
const squares = new Map();
for (const word of Object.values(words)) word.cells.forEach(([r,c], i) => squares.set(`${r},${c}`, word.answer[i]));
const numbers = Object.fromEntries(Object.values(words).map(word => [word.cells[0].join(','), word.label.split(' ')[0]]));
const inputs = new Map();
let activeWord = 'ribbon';
for (let r = 0; r < 9; r++) for (let c = 0; c < 10; c++) {
  const coord = `${r},${c}`;
  const cell = document.createElement('div');
  if (squares.has(coord)) {
    cell.className = 'cell';
    const input = document.createElement('input');
    input.maxLength = 1; input.autocomplete = 'off'; input.spellcheck = false;
    input.setAttribute('autocapitalize','characters');
    input.setAttribute('aria-label', `Row ${r+1}, column ${c+1}${numbers[coord] ? ', clue '+numbers[coord] : ''}`);
    input.dataset.coord = coord;
    if (numbers[coord]) { const label = document.createElement('label'); label.textContent = numbers[coord]; cell.append(label); }
    cell.append(input); inputs.set(coord, input);
    input.addEventListener('focus', () => {
      if (!words[activeWord].cells.some(pos => pos.join(',') === coord)) activeWord = Object.keys(words).find(key => words[key].cells.some(pos => pos.join(',') === coord));
      input.select();
    });
    input.addEventListener('input', () => {
      input.value = input.value.replace(/[^a-z]/ig, '').toUpperCase();
      cell.classList.remove('correct');
      if (input.value) moveInWord(coord, 1);
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Backspace' && !input.value) { event.preventDefault(); moveInWord(coord, -1); }
      const directions = {ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};
      if (directions[event.key]) {
        event.preventDefault();
        const [dr,dc] = directions[event.key];
        const target = inputs.get(`${r+dr},${c+dc}`);
        if (target) {
          const match = Object.keys(words).find(key => words[key].cells.some(pos => pos.join(',') === coord) && words[key].cells.some(pos => pos.join(',') === target.dataset.coord));
          if (match) activeWord = match;
          target.focus();
        }
      }
      if (event.key === 'Enter') $('#check-crossword').click();
    });
  } else cell.setAttribute('aria-hidden', 'true');
  $('#crossword').append(cell);
}
function moveInWord(coord, delta) {
  const cells = words[activeWord].cells.map(pos => pos.join(','));
  const next = inputs.get(cells[cells.indexOf(coord)+delta]);
  if (next) next.focus();
}
document.querySelectorAll('[data-clue]').forEach(button => button.addEventListener('click', () => {
  activeWord = button.dataset.clue;
  inputs.get(words[activeWord].cells[0].join(',')).focus();
}));
$('#check-crossword').addEventListener('click', () => {
  let correct = true;
  inputs.forEach((input, coord) => {
    const match = input.value.toUpperCase() === squares.get(coord);
    input.parentElement.classList.toggle('correct', match);
    if (!match) correct = false;
  });
  $('#crossword-feedback').textContent = correct ? 'Every word in its right place. Beautifully done.' : 'The green squares are right. Give the others another little look.';
  if (correct) finish();
});
$('#crossword-hint').addEventListener('click', () => {
  const word = words[activeWord];
  $('#crossword-feedback').textContent = `${word.label}: starts with ${word.answer[0]}. Tap a clue to choose a different word.`;
});
let riddleHints = 0;
$('#riddle-form').addEventListener('submit', event => {
  event.preventDefault();
  const answer = $('#riddle-answer').value.toLowerCase().replace(/[^a-z ]/g,'').trim().replace(/\s+/g,' ');
  if (['echo','an echo','the echo','echoes'].includes(answer)) {
    $('#riddle-feedback').textContent = 'An echo. It returns your words, not your wishes. The last secret is yours.';
    finish();
  } else $('#riddle-feedback').textContent = 'Not quite. Look for one answer that fits all four clues.';
});
$('#riddle-hint').addEventListener('click', () => {
  const hints = [
    'The voice doesn’t belong to a creature. Think about what an empty temple does to sound.',
    'Call into a cavern. What comes back a moment later?',
    'Four letters, beginning with E. Your voice, returned to you.'
  ];
  $('#riddle-feedback').textContent = hints[Math.min(riddleHints++, hints.length - 1)];
  $('#riddle-hint').textContent = riddleHints < hints.length ? 'Another hint?' : 'Show the last hint again';
});

// Fixed-step, forgiving platforming. Rendering is entirely silent.
const canvas = $('#platform');
const ctx = canvas.getContext('2d');
const ledges = [
  {x:0,y:309,w:145}, {x:180,y:270,w:115}, {x:335,y:230,w:110},
  {x:480,y:270,w:130}, {x:650,y:230,w:110}, {x:800,y:190,w:115},
  {x:955,y:230,w:130}, {x:1125,y:185,w:110}, {x:1280,y:225,w:120},
  {x:1440,y:185,w:110}, {x:1590,y:145,w:170}
];
const starLedges = [1, 2, 4, 6, 8, 9];
const goalLedge = ledges[ledges.length - 1];
const worldWidth = goalLedge.x + goalLedge.w;
const flagX = worldWidth - 28;
const spawnPoint = {x:35, y:ledges[0].y - 28};
const respawnFrames = 72;
let sparks, player, checkpoint, won, respawn = null, cameraX = 0, lastTime = 0, accumulator = 0;
const keys = {left:false, right:false};
let jumpRequested = false;
function resetPlatform() {
  sparks = starLedges.map(i => ({x:ledges[i].x + ledges[i].w / 2, y:ledges[i].y - 24, taken:false}));
  cameraX = 0; respawn = null;
  player = {...spawnPoint,vx:0,vy:0,grounded:true};
  checkpoint = 0; won = false; jumpRequested = false; keys.left = keys.right = false;
  $('#spark-count').textContent = `★ 0 / ${sparks.length} stars`;
  $('#platform-feedback').textContent = 'No timer. No rush. You’ve got this.';
  draw();
}
function requestJump() { if (stage === 1 && !$('#game-card').hidden && !respawn) jumpRequested = true; }
function beginRespawn() {
  respawn = {tick:0, fromCamera:Math.max(0, Math.min(worldWidth - canvas.width, player.x - 240))};
  player = {...spawnPoint, vx:0, vy:0, grounded:true};
  checkpoint = 0;
  keys.left = keys.right = jumpRequested = false;
  $('#platform-feedback').textContent = 'Back to the trailhead! Your collected stars are safe.';
  if (reducedMotion.matches) { respawn = null; cameraX = 0; }
}
const gameKeys = ['ArrowLeft','ArrowRight','ArrowUp',' ','a','d','w'];
document.addEventListener('keydown', e => {
  if (stage !== 1 || $('#game-card').hidden || e.ctrlKey || e.altKey || e.metaKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (!gameKeys.includes(k)) return;
  if (e.target.tagName === 'BUTTON' && k === ' ') return;
  e.preventDefault();
  if (['ArrowLeft','a'].includes(k)) keys.left = true;
  if (['ArrowRight','d'].includes(k)) keys.right = true;
  if (['ArrowUp',' ','w'].includes(k) && !e.repeat) requestJump();
});
document.addEventListener('keyup', e => {
  if (['ArrowLeft','a','A'].includes(e.key)) keys.left = false;
  if (['ArrowRight','d','D'].includes(e.key)) keys.right = false;
});
window.addEventListener('blur', () => { keys.left = keys.right = false; jumpRequested = false; });
for (const event of ['selectstart','contextmenu','dragstart']) {
  $('.touch-controls').addEventListener(event, e => e.preventDefault());
}
for (const direction of ['left','right']) {
  const button = $('#'+direction);
  button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); keys[direction] = true; });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event, () => keys[direction] = false);
}
$('#jump').addEventListener('pointerdown', e => { e.preventDefault(); requestJump(); });
$('#jump').addEventListener('click', requestJump);
$('#reset-platform').addEventListener('click', resetPlatform);
function update() {
  if (won) return;
  if (respawn) {
    respawn.tick++;
    jumpRequested = false;
    if (respawn.tick >= respawnFrames) {
      respawn = null; cameraX = 0;
      keys.left = keys.right = false;
    }
    return;
  }
  player.vx = (Number(keys.right)-Number(keys.left))*3.1;
  if (jumpRequested && player.grounded) { player.vy = -10.3; player.grounded = false; }
  jumpRequested = false;
  const previousBottom = player.y + 28;
  player.vy += .43;
  player.x = Math.max(0, Math.min(worldWidth - 20, player.x + player.vx));
  player.y += player.vy;
  player.grounded = false;
  ledges.forEach((ledge, i) => {
    if (player.vy >= 0 && previousBottom <= ledge.y && player.y+28 >= ledge.y && player.x+20 > ledge.x && player.x < ledge.x+ledge.w) {
      player.y = ledge.y-28; player.vy = 0; player.grounded = true; checkpoint = i;
    }
  });
  for (const spark of sparks) {
    if (!spark.taken && Math.abs(player.x+10-spark.x)<25 && Math.abs(player.y+14-spark.y)<32) {
      spark.taken = true;
      $('#spark-count').textContent = `★ ${sparks.filter(s => s.taken).length} / ${sparks.length} stars`;
    }
  }
  if (player.y > 390) {
    beginRespawn();
    return;
  }
  if (player.x + 20 >= flagX && player.grounded && checkpoint === ledges.length - 1) {
    const missing = sparks.filter(s => !s.taken).length;
    if (missing === 0) { won = true; $('#platform-feedback').textContent = 'All six stars are home. Merry Christmas, little adventurer.'; finish(); }
    else $('#platform-feedback').textContent = `The cabin needs every star! ${missing} still ${missing === 1 ? 'waits' : 'wait'} along the trail. Head left to find ${missing === 1 ? 'it' : 'them'}.`;
  }
}
function draw() {
  if (!player) return;
  ctx.fillStyle='#173e37'; ctx.fillRect(0,0,660,360);
  ctx.fillStyle='#e4dcad'; ctx.beginPath(); ctx.arc(555,49,21,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#173e37'; ctx.beginPath(); ctx.arc(563,43,20,0,Math.PI*2); ctx.fill();
  for (let i=0;i<28;i++) { ctx.fillStyle=i%3 ? '#77948a' : '#d6d7b4'; ctx.fillRect((i*137+31)%660,(i*47+12)%230,2,2); }
  cameraX = respawn
    ? respawn.fromCamera * Math.pow(1 - Math.min(respawn.tick / 42, 1), 3)
    : Math.max(0, Math.min(worldWidth - canvas.width, player.x - 240));
  for (let i=0;i<13;i++) {
    const x=i*71-15-(cameraX*.22)%71, y=145+(i%3)*24;
    ctx.fillStyle='#214c42'; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-64,340); ctx.lineTo(x+64,340); ctx.fill();
    ctx.fillStyle='#285247'; ctx.beginPath(); ctx.moveTo(x+28,y+30); ctx.lineTo(x-17,360); ctx.lineTo(x+73,360); ctx.fill();
  }
  ctx.save();ctx.translate(-cameraX,0);
  for (const ledge of ledges) {
    ctx.fillStyle='#52664b'; ctx.fillRect(ledge.x,ledge.y,ledge.w,360-ledge.y);
    ctx.fillStyle='#f2eed8'; ctx.fillRect(ledge.x,ledge.y,ledge.w,6);
    ctx.fillStyle='#bfc6a7'; ctx.fillRect(ledge.x,ledge.y+6,ledge.w,4);
    ctx.fillStyle='#657355'; for (let i=12;i<ledge.w;i+=25) ctx.fillRect(ledge.x+i,ledge.y+22,5,3);
  }
  drawChristmasDetails();
  ctx.strokeStyle='#d8c99b'; ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(flagX,goalLedge.y);ctx.lineTo(flagX,goalLedge.y-56);ctx.stroke();
  ctx.fillStyle=sparks.every(s=>s.taken)?'#9bc78c':'#c56951';ctx.beginPath();ctx.moveTo(flagX+1,goalLedge.y-56);ctx.lineTo(flagX+24,goalLedge.y-47);ctx.lineTo(flagX+1,goalLedge.y-38);ctx.fill();
  for (const spark of sparks) if (!spark.taken) {
    ctx.fillStyle='#e8c36b';ctx.beginPath();
    for(let point=0;point<10;point++) { const angle=point*Math.PI/5-Math.PI/2, radius=point%2?4:10; const x=spark.x+Math.cos(angle)*radius, y=spark.y+Math.sin(angle)*radius; if(point===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); }
    ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff0b4';ctx.fillRect(spark.x-1,spark.y-4,2,6);
  }
  const {x,y}=player;
  const materialize = respawn ? Math.max(0, Math.min(1, (respawn.tick - 36) / 36)) : 1;
  ctx.save();
  if (respawn) {
    // Snow-puff arrival, then a gentle pop back into the world (no flashing).
    if (materialize > 0) {
      ctx.fillStyle=`rgba(245,240,219,${(1-materialize)*.8})`;
      for (let i=0;i<10;i++) {
        const angle=i*Math.PI*2/10;
        ctx.beginPath();ctx.arc(x+10+Math.cos(angle)*(12+materialize*24),y+18+Math.sin(angle)*(8+materialize*16),2+materialize*2,0,Math.PI*2);ctx.fill();
      }
    }
    const scale=.6+.4*(1-Math.pow(1-materialize,3));
    ctx.globalAlpha=materialize;
    ctx.translate(x+10,y+28);ctx.scale(scale,scale);ctx.translate(-x-10,-y-28);
  }
  ctx.fillStyle='#cf6a51'; ctx.fillRect(x+2,y+11,16,13);
  ctx.fillStyle='#f1d5af'; ctx.fillRect(x+4,y+3,12,10);
  ctx.fillStyle='#c4523d';ctx.beginPath();ctx.moveTo(x+3,y+3);ctx.lineTo(x+9,y-10);ctx.lineTo(x+20,y-2);ctx.lineTo(x+16,y+3);ctx.fill();
  ctx.fillStyle='#f0e9d3';ctx.fillRect(x+1,y+3,18,4);ctx.fillRect(x+18,y-4,5,5);
  ctx.fillStyle='#203b31';ctx.fillRect(x+11,y+8,2,2);ctx.fillRect(x+3,y+24,5,4);ctx.fillRect(x+13,y+24,5,4);
  ctx.fillStyle='#e4bf6c';ctx.fillRect(x+2,y+13,16,3);ctx.fillRect(x-2,y+14,6,3);
  ctx.restore();
  ctx.restore();
  const drift=reducedMotion.matches?0:lastTime*.012;
  ctx.fillStyle='#f7f3df99';
  for(let i=0;i<32;i++) ctx.fillRect((i*97+Math.sin(i)*10)%660,(i*61+drift)%350,2,2);
  ctx.fillStyle='#f5ecd1';ctx.font='11px sans-serif';ctx.textAlign='right';
  ctx.fillText(cameraX < worldWidth-canvas.width ? 'CABIN →' : 'COLLECT EVERY STAR',640,62);
  ctx.textAlign='left';
  if (respawn) {
    ctx.fillStyle='#173e37dd';ctx.fillRect(207,72,246,34);
    ctx.fillStyle='#f5ecd1';ctx.font='14px Georgia';ctx.textAlign='center';
    ctx.fillText('A little tumble. A fresh start.',330,94);ctx.textAlign='left';
  }
}
function drawChristmasDetails() {
  // Fairy lights, a decorated fir, parcels, and a warm cabin; no new obstacles.
  ctx.strokeStyle='#759079';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,12);
  for(let x=0;x<=worldWidth;x+=5) ctx.lineTo(x,12+Math.abs(Math.sin(x/660*Math.PI))*27);
  ctx.stroke();
  for(let x=18;x<worldWidth;x+=32) {
    const y=16+Math.abs(Math.sin(x/660*Math.PI))*27;
    ctx.fillStyle='#f5d98a22';ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=(x%3===0)?'#e5ad72':'#f9df94';ctx.fillRect(x-2,y,4,5);
  }
  ctx.fillStyle='#70533d';ctx.fillRect(87,279,6,30);
  for(let tier=0;tier<3;tier++) {
    const top=197+tier*27, half=23+tier*12;
    ctx.fillStyle=tier%2?'#386548':'#2d593f';ctx.beginPath();ctx.moveTo(90,top);ctx.lineTo(90-half,top+58);ctx.lineTo(90+half,top+58);ctx.fill();
    ctx.fillStyle='#e6ead7';ctx.beginPath();ctx.moveTo(90,top);ctx.lineTo(80,top+15);ctx.lineTo(90,top+11);ctx.lineTo(100,top+15);ctx.fill();
    ctx.strokeStyle='#d3b467';ctx.beginPath();ctx.moveTo(90-half*.6,top+40);ctx.quadraticCurveTo(90,top+54,90+half*.6,top+40);ctx.stroke();
    for(let j=0;j<3;j++) {ctx.fillStyle=j%2?'#ecc66e':'#c35a48';ctx.beginPath();ctx.arc(90+(j-1)*half*.48,top+43+(j===1?5:0),3,0,Math.PI*2);ctx.fill();}
  }
  // A ribbon topper keeps decorative ornaments distinct from collectible stars.
  ctx.fillStyle='#c65b48';ctx.beginPath();ctx.moveTo(90,195);ctx.lineTo(79,187);ctx.lineTo(79,201);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(90,195);ctx.lineTo(101,187);ctx.lineTo(101,201);ctx.closePath();ctx.fill();
  ctx.fillStyle='#edce87';ctx.fillRect(88,192,4,5);
  for(const gift of [{x:105,y:292,w:20,h:17,color:'#ad4b3c'},{x:72,y:297,w:15,h:12,color:'#bd9954'},{x:585,y:255,w:17,h:15,color:'#b65a48'},{x:1060,y:215,w:17,h:15,color:'#bd9954'},{x:1210,y:170,w:17,h:15,color:'#b65a48'}]) {
    ctx.fillStyle=gift.color;ctx.fillRect(gift.x,gift.y,gift.w,gift.h);
    ctx.fillStyle='#e9cf8b';ctx.fillRect(gift.x+gift.w/2-2,gift.y,4,gift.h);ctx.fillRect(gift.x,gift.y+4,gift.w,3);
  }
  ctx.save();ctx.translate(goalLedge.x+24-576,goalLedge.y-136);
  ctx.fillStyle='#aa6149';ctx.fillRect(576,94,42,42);
  ctx.fillStyle='#674332';ctx.beginPath();ctx.moveTo(570,95);ctx.lineTo(597,72);ctx.lineTo(624,95);ctx.fill();
  ctx.strokeStyle='#eee9d7';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(570,94);ctx.lineTo(597,72);ctx.lineTo(624,94);ctx.stroke();
  ctx.fillStyle='#f6d58a';ctx.fillRect(581,101,11,12);ctx.fillRect(604,101,9,12);
  ctx.fillStyle='#614333';ctx.fillRect(593,116,10,20);
  ctx.fillStyle='#416447';ctx.beginPath();ctx.arc(598,121,4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#cb6650';ctx.fillRect(596,123,4,2);
  ctx.restore();
}
function frame(time) {
  if (stage === 1 && !$('#game-card').hidden && !document.hidden) {
    if (!lastTime) lastTime = time;
    accumulator += Math.min(time-lastTime, 50);
    while (accumulator >= 1000/60) { update(); accumulator -= 1000/60; }
    draw();
  } else accumulator = 0;
  lastTime = time;
  requestAnimationFrame(frame);
}
resetPlatform();
if (completed > 0) inputs.forEach((input, coord) => { input.value = squares.get(coord); input.parentElement.classList.add('correct'); });
showStage(stage);
if (completed === 3) reveal();
requestAnimationFrame(frame);
