const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

// Lightweight DOM harness for state transitions and deterministic game physics.
// This is not a substitute for visual/browser testing.
function setup(saved = '0', reducedMotion = true) {
  const elements = new Map();
  class Element {
    constructor() {
      this.hidden = false; this.value = ''; this.dataset = {}; this.style = {}; this.width=660; this.height=360;
      this.events = {}; this.children = []; this.classList = {add(){},remove(){},toggle(){}};
    }
    addEventListener(name, cb) { this.events[name] = cb; }
    setAttribute() {} removeAttribute() {} focus() {} select() {} scrollIntoView() {} remove() {}
    append(child) { this.children.push(child); child.parentElement = this; }
    querySelector() { return new Element(); }
    click() { this.events.click?.({preventDefault(){}}); }
    getContext() { return new Proxy({}, {get: () => () => {}}); }
  }
  const get = s => { if (!elements.has(s)) elements.set(s,new Element()); return elements.get(s); };
  const stages = [0,1,2].map(i => { const e = new Element(); e.dataset.stage=String(i); return e; });
  const headings = [new Element(),new Element(),new Element()];
  const context = vm.createContext({
    document: {querySelector:get,querySelectorAll:s=>s==='[data-stage]'?stages:s==='.panel h2'?headings:[],createElement:()=>new Element(),addEventListener(){}},
    window: {matchMedia:()=>({matches:reducedMotion}),addEventListener(){},confirm:()=>true},
    localStorage: {getItem:()=>saved,setItem(){}}, requestAnimationFrame(){},setTimeout(){},console
  });
  vm.runInContext(fs.readFileSync('app.js','utf8'),context);
  return {run:code=>vm.runInContext(code,context),get,stages};
}
test('nine crossword entries have matching intersections and form one connected puzzle',()=>{
  const {run}=setup();
  const words=JSON.parse(run('JSON.stringify(Object.values(words))'));
  assert.equal(words.length,9);
  const grid=new Map();
  for(const word of words) word.cells.forEach((pos,i)=>{
    assert.ok(pos[0]>=0 && pos[0]<9 && pos[1]>=0 && pos[1]<10);
    const key=pos.join(',');
    if(grid.has(key)) assert.equal(grid.get(key),word.answer[i]);
    grid.set(key,word.answer[i]);
  });
  const connected=new Set([0]);
  for(let pass=0;pass<words.length;pass++) words.forEach((word,i)=>{
    if(words.some((other,j)=>connected.has(j)&&word.cells.some(pos=>other.cells.some(p=>p.join(',')===pos.join(','))))) connected.add(i);
  });
  assert.equal(connected.size,9);
  // Every contiguous horizontal/vertical run is an intentional clue, not an accidental word.
  const answers=new Set(words.map(w=>w.answer));
  for(const [key] of grid) for(const [dr,dc] of [[0,1],[1,0]]) {
    const [r,c]=key.split(',').map(Number);
    if(grid.has(`${r-dr},${c-dc}`)) continue;
    let text='',rr=r,cc=c;
    while(grid.has(`${rr},${cc}`)) {text+=grid.get(`${rr},${cc}`);rr+=dr;cc+=dc;}
    if(text.length>1) assert.ok(answers.has(text),`Unclued run: ${text}`);
  }
});
test('chapters are gated, incorrect entries do not unlock, correct entries do',()=>{
  const {run,get,stages}=setup();
  assert.equal(stages[1].disabled,true);
  get('#check-crossword').click();
  assert.equal(run('completed'),0);
  run('inputs.forEach((input, coord) => input.value = squares.get(coord))');
  get('#check-crossword').click();
  assert.equal(run('completed'),1);
  assert.equal(stages[1].disabled,false);
  get('#next-stage').click();
  assert.equal(run('stage'),1);
});
test('all snowy ledges are reachable and sparks can be collected',()=>{
  const {run}=setup();
  run('showStage(1)');
  // Walk to the launch edge and jump to the centre of each next ledge.
  assert.equal(run('ledges.length'),11);
  for(let i=0;i<10;i++) {
    run(`keys.right=true; for(let f=0;f<120 && player.x < ledges[${i}].x+ledges[${i}].w-30;f++) update(); keys.right=false; jumpRequested=true; update();`);
    run(`for(let frame=0;frame<90;frame++) { keys.right=player.x<ledges[${i+1}].x+ledges[${i+1}].w/2-10; update(); if(player.grounded && checkpoint===${i+1}) break; } keys.right=false;`);
    assert.equal(run('checkpoint'),i+1);
  }
  assert.equal(run('sparks.filter(s=>s.taken).length'),6);
  run('draw()');
  assert.ok(run('cameraX')>0);
  run('keys.right=true; for(let frame=0;frame<40;frame++) update(); keys.right=false;');
  assert.equal(run('won'),true);
  assert.equal(run('completed'),2);
});
test('the cabin requires every star, including any single missing star',()=>{
  for(let missing=0;missing<6;missing++) {
    const {run,get}=setup('1');
    run(`showStage(1); sparks.forEach((s,i)=>s.taken=i!==${missing}); checkpoint=ledges.length-1; player.x=flagX-10; player.y=goalLedge.y-28; player.vy=0; update();`);
    assert.equal(run('won'),false);
    assert.equal(run('completed'),1);
    assert.equal(get('#chapter-complete').hidden,true);
    assert.match(get('#platform-feedback').textContent,/1 still waits/);
    run(`sparks[${missing}].taken=true; update();`);
    assert.equal(run('won'),true);
    assert.equal(run('completed'),2);
  }
});
test('every ledge is reachable in reverse to recover missed stars',()=>{
  const {run}=setup('1');
  run('showStage(1); checkpoint=ledges.length-1; player.x=goalLedge.x+40; player.y=goalLedge.y-28; player.vy=0; player.grounded=true;');
  for(let i=10;i>0;i--) {
    run(`keys.left=true; for(let f=0;f<120 && player.x>ledges[${i}].x+10;f++) update(); keys.left=false; jumpRequested=true; update();`);
    run(`for(let f=0;f<100;f++) {keys.left=player.x>ledges[${i-1}].x+ledges[${i-1}].w/2-10;update();if(player.grounded&&checkpoint===${i-1})break;} keys.left=false;`);
    assert.equal(run('checkpoint'),i-1);
  }
});
test('a fall preserves stars and immediately returns reduced-motion users to the start',()=>{
  const {run}=setup();
  run('checkpoint=6; sparks[0].taken=true; player.x=1000; player.y=400; update();');
  assert.equal(run('player.x'),35);
  assert.equal(run('player.y'),281);
  assert.equal(run('checkpoint'),0);
  assert.equal(run('cameraX'),0);
  assert.equal(run('respawn'),null);
  assert.equal(run('sparks[0].taken'),true);
});
test('animated respawn eases the camera home, locks movement, and can be reset',()=>{
  const {run}=setup('1',false);
  run('showStage(1); checkpoint=6; sparks[0].taken=true; player.x=1000; player.y=400; update(); draw();');
  const initialCamera=run('cameraX');
  assert.ok(initialCamera>0);
  assert.equal(run('respawn.tick'),0);
  run('keys.right=true; jumpRequested=true; for(let i=0;i<21;i++) update(); draw();');
  assert.equal(run('player.x'),35);
  assert.equal(run('player.y'),281);
  assert.ok(run('cameraX')<initialCamera);
  assert.ok(run('cameraX')>0);
  run('for(let i=0;i<51;i++) update(); draw();');
  assert.equal(run('respawn'),null);
  assert.equal(run('cameraX'),0);
  assert.equal(run('keys.right'),false);
  assert.equal(run('jumpRequested'),false);
  assert.equal(run('sparks[0].taken'),true);
  run('keys.right=true; update();');
  assert.ok(run('player.x')>35);
  run('player.y=400; update(); resetPlatform();');
  assert.equal(run('respawn'),null);
  assert.equal(run('player.x'),35);
  assert.equal(run('sparks.some(s=>s.taken)'),false);
});
test('riddle unlocks the reveal, saved completion restores, reset clears',()=>{
  const {run,get}=setup('2');
  get('#riddle-answer').value='a tree';
  get('#riddle-form').events.submit({preventDefault(){}});
  assert.equal(run('completed'),2);
  get('#riddle-answer').value='you';
  get('#riddle-form').events.submit({preventDefault(){}});
  assert.equal(run('completed'),2);
  get('#riddle-hint').click();
  assert.match(get('#riddle-feedback').textContent,/sound/);
  get('#riddle-hint').click();
  assert.match(get('#riddle-feedback').textContent,/cavern/);
  get('#riddle-answer').value='An ECHO!';
  get('#riddle-form').events.submit({preventDefault(){}});
  assert.equal(run('completed'),3);
  get('#next-stage').click();
  assert.equal(get('#reveal').hidden,false);
  assert.equal(get('#game-card').hidden,true);
  get('#play-again').click();
  assert.equal(run('completed'),0);
  assert.equal(run('stage'),0);
  assert.equal(run('riddleHints'),0);
  assert.equal(get('#riddle-hint').textContent,'A little hint?');
  assert.equal(get('#reveal').hidden,true);
  const restored=setup('3');
  assert.equal(restored.get('#reveal').hidden,false);
});
