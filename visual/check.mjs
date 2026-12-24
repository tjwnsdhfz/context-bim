import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('index.html');
const scripts = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
assert.deepEqual(scripts, ['../hall.js','logic.js','view.js']);
assert.doesNotMatch(html + read('view.js') + read('logic.js') + read('style.css'),
  /type=["']module|fetch\s*\(|(?:href|src)=["'](?:https?:|\/\/)|@import|@font-face|script-src/i);

const context = vm.createContext({});
const run = file => vm.runInContext(read(file), context, {filename:file});
run(scripts[0]);
run(scripts[1]);
const hall = vm.runInContext('hall', context);
const {createReview, names, reasons, panels, width, height, unionArea, intersect} = context.FacadeReview;
const review = createReview(hall);
const raw = JSON.stringify(hall);
const plain = value => JSON.parse(JSON.stringify(value));
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7, a+' ≠ '+b);
assert.equal(hall.length,11);
assert.equal(width,1206);
assert.equal(height,1280);
assert.deepEqual(plain(names),{approved:'채택',unknown:'보류',excluded:'제외'});
for (const [state,ids] of Object.entries({
  approved:['004','005','006'], unknown:['002','007','008','009','010','011'], excluded:['001','003']
})) assert.deepEqual(Array.from(hall.filter(d => d.state === state), d => d.id),ids);

const excerpt = read('../review.js').match(/const koreanReasons\s*=\s*(\{[\s\S]*?\n\});/);
assert.ok(excerpt);
assert.deepEqual(plain(reasons),plain(vm.runInNewContext('('+excerpt[1]+')')));
const facade = read('../facade.svg');
assert.ok(facade.includes('viewBox="0 0 1206 1280"'));
assert.ok(read('../perspective.svg').includes('viewBox="0 0 1280 720"'));
const strips = [...facade.matchAll(/<path d="M(\d+) -12L(\d+) -12L\2 1290L\1 1290Z" fill="url\(#porcelain\)"/g)];
assert.equal(strips.length,4);
assert.deepEqual(plain(panels),strips.map(m => [+m[1],0,+m[2],height]));
for (const d of hall) {
  const [x,y,r,b] = d.box;
  assert.deepEqual(plain(d.photo),[[x,y],[r,y],[r,b],[x,b]]);
  assert.ok(x>=0 && x<r && r<=width && y>=0 && y<b && b<=height);
  assert.ok(d.reason && reasons[d.id]);
  for (const [key,w,h] of [['source',1280,720],['model',1920,1080]]) {
    assert.equal(d[key].length,4);
    for (const [px,py] of d[key]) assert.ok(px>=0 && px<=w && py>=0 && py<=h);
  }
}
const initial = review.summary();
assert.deepEqual(plain(initial.counts),{approved:3,unknown:6,excluded:2});
close(initial.area,355032.617613);
close(initial.percent,22.999107173313);
assert.equal(review.evidence('001').percent.toFixed(2),'63.26');
assert.equal(review.evidence('003').percent.toFixed(2),'51.91');
for (const [id,target,pct] of [['008','006','99.63'],['009','005','99.61'],['010','004','99.95']]) {
  const overlap = review.evidence(id);
  assert.deepEqual(Array.from(overlap.overlaps,t => t.id),[target]);
  assert.equal(overlap.percent.toFixed(2),pct);
}
review.decide('003','approved');
close(review.summary().area,585473.731096);
assert.equal(review.summary().percent.toFixed(2),'37.93');
review.reset();
review.decide('008','approved');
close(review.summary().area,355147.945485);
assert.ok(review.summary().area < initial.area + unionArea([hall[7].box]));
assert.equal(review.summary().percent.toFixed(2),'23.01');
assert.equal(unionArea([]),0);
assert.equal(unionArea([[0,0,2,2],[1,1,3,3],[0,0,2,2]]),7);
assert.equal(unionArea([[0,0,5,5],[1,1,2,3],[5,0,6,5]]),30);
assert.equal(intersect([0,0,1,1],[1,0,2,1]),null);
assert.throws(() => review.decide('000','approved'),/번호/);
assert.throws(() => review.decide('001','other'),/판단/);

// 독립 검산. x, y 경계로 만든 각 셀의 중심을 덮는 후보를 비트로 기록한다.
const edges = k => [...new Set(hall.flatMap(d => [d.box[k],d.box[k+2]]))].sort((a,b)=>a-b);
const xs=edges(0), ys=edges(1), cells=[];
for (let i=1; i<xs.length; i++) for (let j=1; j<ys.length; j++) {
  const x=(xs[i]+xs[i-1])/2, y=(ys[j]+ys[j-1])/2;
  let cover=0;
  hall.forEach(({box:[l,t,r,b]},k) => {
    if (l<x && x<r && t<y && y<b) cover |= 1<<k;
  });
  cells.push({cover,area:(xs[i]-xs[i-1])*(ys[j]-ys[j-1])});
}
const combinations = 2**hall.length;
for (let mask=0; mask<combinations; mask++) {
  hall.forEach((d,i) => review.decide(d.id,mask & (1<<i) ? 'approved':'excluded'));
  const result = review.summary();
  const expected = cells.reduce((sum,c) => sum + (c.cover & mask ? c.area : 0),0);
  close(result.area,expected);
  close(result.percent,expected*100/(width*height));
  if (!mask) {
    assert.equal(result.percent,0);
    assert.equal(result.counts.excluded,11);
  }
}
review.reset();
assert.deepEqual(review.summary(),initial);
assert.equal(JSON.stringify(hall),raw);

const preview = read('preview.svg');
assert.doesNotMatch(preview,/<(?:image|script|foreignObject)\b|(?:href="|url\()(?!#)|@import/i);
for (const value of [
  'AI 후보 '+hall.length+'개',initial.approved.map(d=>d.id).join(' · '),
  initial.percent.toFixed(2)+'%', '003번 면적의 '+review.evidence('003').percent.toFixed(2)+'%',
  ...Object.keys(names).map(state=>names[state]+' '+initial.counts[state]+'개')
]) assert.ok(preview.includes('>'+value+'<') || preview.includes('　'+value+'<'),value);
const points = list => list.map(p=>p.join(',')).join(' ');
for (const d of hall) for (const side of ['pre','post']) {
  assert.ok(preview.includes('id="'+side+'-'+d.id+'" points="'+points(d.photo)+'"'));
}
assert.match(html,/004번 한 곳만 바꾼 모델 전후 비교/);
for (const file of ['model-before.png','model.png']) {
  assert.ok(html.includes('src="../'+file+'"'));
  const png=readFileSync(new URL('../'+file,import.meta.url));
  assert.equal(png.readUInt32BE(16),1920);
  assert.equal(png.readUInt32BE(20),1080);
}

// 실제 화면 스크립트의 이벤트와 출력값을 최소 DOM으로 확인한다. 브라우저 배치 검사는 별도다.
class Element {
  constructor() { this.dataset={}; this.children=[]; this.attrs={}; this.clientWidth=170; }
  setAttribute(k,v) { this.attrs[k]=String(v); }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children=items; }
  addEventListener(k,fn) { this[k]=fn; }
  getBoundingClientRect() { return {left:0,top:0,width:170,height:180,right:170,bottom:180}; }
}
const dom = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const buttons = Array.from(html.matchAll(/<button data-state="(\w+)"/g),m=>{
  const el=new Element(); el.dataset.state=m[1]; return el;
});
context.window = new Element();
context.document = Object.assign(new Element(),{
  getElementById:id=>dom[id], querySelectorAll:()=>buttons,
  createElement:()=>new Element(), createElementNS:()=>new Element()
});
run(scripts[2]);
assert.equal(dom.tabs.children.length,11);
const lastPoints = id => dom[id].children.at(-1).attrs.points;
for (const [i,d] of hall.entries()) {
  dom.tabs.children[i].onclick();
  assert.equal(dom.reason.textContent,reasons[d.id]);
  assert.ok(dom.original.textContent.includes(d.reason));
  for (const key of ['source','model']) assert.equal(lastPoints(key),points(d[key]));
  for (const id of ['before','after']) {
    assert.equal(dom[id].children.filter(el=>el.attrs.stroke==='#164ed6').at(-1).attrs.points,points(d.photo));
  }
  for (const id of ['modelBefore','modelAfter']) assert.equal(lastPoints(id),points(hall[3].model));
  assert.ok(dom.leader.children.length);
  buttons.find(b=>b.dataset.state==='excluded').onclick();
}
assert.equal(dom.area.textContent,'0.00%');
dom.reset.onclick();
assert.equal(dom.area.textContent,'23.00%');
assert.equal(dom.ids.textContent,'004 · 005 · 006');
buttons.find(b=>b.dataset.state==='approved').onclick();
assert.equal(dom.area.textContent,'37.93%');
context.document.keydown({key:'ArrowRight',preventDefault(){}});
assert.equal(dom.reason.textContent,reasons['004']);
dom.reset.onclick();
assert.equal(dom.reason.textContent,reasons['003']);
assert.equal(JSON.stringify(hall),raw);
console.log('context-bim | 후보 11개 · 채택 3 / 보류 6 / 제외 2 · 입면 23.00% · 전부 제외 0.00%');
console.log('합집합 '+combinations+'가지 · 근거/좌표 · 미리보기 · 선택/변경/초기화(모의 DOM) 통과');
