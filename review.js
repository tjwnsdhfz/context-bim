'use strict';
const el=id=>document.getElementById(id);
const all=q=>Array.from(document.querySelectorAll(q));
const stateLabel={approved:'채택',excluded:'제외',unknown:'미확인'};
const koreanReasons={
  '001':'범위가 사진 전체에 가깝습니다. 유리 사이의 불투명 패널까지 한꺼번에 포함합니다.',
  '003':'가운데와 오른쪽 유리 띠 사이에 있는 불투명 패널까지 포함합니다. 004번의 폭과 비교해 보세요.',
  '004':'한가운데 유리 띠의 양쪽 경계가 위아래로 이어집니다. 출입문인지, 열리는 창인지는 확인되지 않았습니다.',
  '005':'중앙 오른쪽의 유리 띠를 위에서 아래까지 따라갑니다. 유리에 비친 작은 창은 따로 옮기지 않았습니다.',
  '006':'중앙 왼쪽의 유리 띠가 사진 원본에서도 연속됩니다. 반사된 창과 실제 유리면을 구분했습니다.',
  '002':'오른쪽 가장자리에서 유리면이 잘려 끝선을 확인하기 어렵습니다.',
  '007':'왼쪽 가장자리에서 유리면이 잘려 시작점을 확인하기 어렵습니다.',
  '008':'006번 위쪽과 겹칩니다. 별도의 창인지 맞은편 창이 유리에 비친 것인지 구분하기 어렵습니다.',
  '009':'005번 위쪽과 겹칩니다. 별도의 창인지 맞은편 창이 유리에 비친 것인지 구분하기 어렵습니다.',
  '010':'004번 위쪽에 포함된 작은 영역입니다. 사진만으로 별도의 창을 확정할 수 없습니다.',
  '011':'오른쪽 끝 유리의 일부만 잡혔습니다. 반사된 상과 창의 경계를 구분하기 어렵습니다.'
};
let current='003', group=false;
const answers=new Map(), shown=new Set();
const accepted=hall.filter(d=>d.state==='approved');
const byId=id=>hall.find(d=>d.id===id);
function activate(button,on){button.setAttribute('aria-pressed',String(on))}
function polygons(items,kind){
  return items.map(d=>'<polygon points="'+d[kind].map(pair=>pair.join(',')).join(' ')+'"/>').join('');
}
function choose(id){
  if(!byId(id))return;
  current=id;group=false;
  draw();
}
function step(delta){
  const i=hall.findIndex(d=>d.id===current);
  choose(hall[(i+delta+hall.length)%hall.length].id);
}
const notes=new Map();
 el('memo').oninput=()=>{
   if(el('memo').value.trim())notes.set(current,el('memo').value);else notes.delete(current);
   el('export').disabled=!(answers.size||notes.size);
   el('clear').disabled=!(answers.size||shown.size||notes.size)
 };
 el('export').onclick=()=>{
   const result={title:'Context-BIM · 방문자 연습 기록',scope:'11개 후보와 발표 시연 기록의 비교. 실측 정답과의 일치율이 아님.',items:hall.filter(d=>answers.has(d.id)||notes.has(d.id)).map(d=>({
    id:d.id,decision:stateLabel[answers.get(d.id)]||'판단 전',memo:notes.get(d.id)||'',reference:stateLabel[d.state],excerpt:koreanReasons[d.id]
   }))};
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
   link.download='Context-BIM-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1200);
 };
function showReview(){
  el('memo').value=notes.get(current)||'';el('export').disabled=!(answers.size||notes.size);
  const d=byId(current), choice=answers.get(current);
  const preview=shown.has(current);
  const result=el('result');
  all('[data-choice]').forEach(b=>activate(b,b.dataset.choice===choice));
  result.replaceChildren();
  if(choice||preview){
    const title=document.createElement('strong');
    title.textContent=(choice?'내 판단  '+stateLabel[choice]+'　 /　':'')+'시연 기록  '+stateLabel[d.state];
    const copy=document.createElement('p');
    copy.textContent=koreanReasons[current];
    result.append(title,copy);
  }else{
    const show=document.createElement('button');
    show.textContent='시연 기록 먼저 보기  ↗';
    show.className='link';
    show.addEventListener('click',()=>{shown.add(current);showReview()});
    result.append(show);
  }
  el('progress').textContent='연습 '+ answers.size+' / '+hall.length;
  el('clear').disabled=!answers.size&&!shown.size&&!notes.size;
  all('[data-id]').forEach(b=>{
    const choice=answers.get(b.dataset.id);
    b.classList.toggle('done',!!choice);
    b.setAttribute('aria-label','후보 '+b.dataset.id+(choice?', 연습 판단 '+stateLabel[choice]:''));
  });
}
function draw(){
  const d=byId(current), items=group?accepted:[d];
  const [x0,y0,x1,y1]=d.box;
  const value=group?'006 · 004 · 005':d.id;
  all('[data-id]').forEach(b=>activate(b,items.some(t=>t.id===b.dataset.id)));
  activate(el('group'),group);
  el('group').textContent=group?'개별 후보로 돌아가기':'채택한 3개 함께 보기';
  el('number').textContent=group?'채택한 유리면':value;
  el('figureId').textContent=group?'3개':value;
  el('summary').hidden=!group;
  el('single').hidden=group;
  document.querySelector('.steps').hidden=group;
  document.querySelector('dl').hidden=group;
  el('label').textContent=d.label;
  el('bounds').textContent='폭 '+((x1-x0)/1206*100).toFixed(1)+'%  ·  높이 '+((y1-y0)/1280*100).toFixed(1)+'%';
  all('[data-photo]').forEach(b=>{
    b.querySelector('svg').innerHTML=polygons(items,b.dataset.photo);
  });
  showReview();
}
const mag=el('zoom');
let selectedView;
function openZoom(kind,compare=false){
  const source=document.querySelector('[data-photo="'+kind+'"]');
  const title={photo:'입면 도해',source:'투시 도해',model:'입체 모델에 투영한 위치'};
  el('zoomTitle').textContent=title[kind]+(compare?'  /  004':'  /  '+el('figureId').textContent);
  selectedView=document.createElement('div');
  selectedView.className='picture '+kind;
  selectedView.append(source.querySelector('img').cloneNode(),source.querySelector('svg').cloneNode(true));
  el('expanded').replaceChildren(selectedView);
  el('compare').hidden=kind!=='model';
  if(kind==='model'){
    if(compare)modelToggle('after');
    else{
      all('[data-view]').forEach(b=>activate(b,false));
      el('zoomNote').textContent='선택한 범위의 예상 위치입니다. 두 버튼으로 004번 한 곳의 유리면 반영 전후를 비교하세요.';
    }
  }else{
    el('zoomNote').textContent=kind==='photo'?'정면으로 보정한 사진의 탐지 좌표를 도해 위에 옮겼습니다. 패널과 반사 무늬는 위치를 설명하기 위한 표현입니다.':'흰 점선은 입면 도해의 범위입니다. 주황색은 선택한 후보를 원래 사진의 시점으로 되돌린 위치입니다.';
  }
  mag.showModal();
}
function modelToggle(which){
  let before=which==='before';
  selectedView.querySelector('img').src=before?'model-before.png':'model.png';
  selectedView.querySelector('img').alt='004 유리면 '+(before?'반영 전':'반영 후');
  selectedView.querySelector('svg').innerHTML=polygons([byId('004')],'model');
  el('zoomTitle').textContent='004 유리면  /  '+(before?'반영 전':'반영 후');
  el('zoomNote').textContent='004번만 바꾼 모델 시연 이미지입니다. 양옆의 006번과 005번은 두 장면 모두에 반영했습니다.';
  all('[data-view]').forEach(b=>activate(b,b.dataset.view===which));
}
for(const d of hall){
  const b=document.createElement('button');
  b.textContent=b.dataset.id=d.id;
  b.addEventListener('click',()=>choose(d.id));
  el('tabs').append(b);
}
el('prev').onclick=()=>step(-1);
el('next').onclick=()=>step(1);
el('group').onclick=()=>{group=!group;draw()};
el('clear').onclick=()=>{answers.clear();shown.clear();notes.clear();showReview()};
all('[data-choice]').forEach(b=>b.onclick=()=>{answers.set(current,b.dataset.choice);showReview()});
all('[data-photo]').forEach(b=>b.onclick=()=>openZoom(b.dataset.photo));
all('[data-view]').forEach(b=>b.onclick=()=>modelToggle(b.dataset.view));
el('beforeAfter').onclick=()=>openZoom('model',true);
el('close').onclick=()=>mag.close();
mag.addEventListener('click',e=>{if(e.target===mag)mag.close()});
document.addEventListener('keydown',e=>{
  if(mag.open||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.target.matches('textarea,input'))return;
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  step(e.key==='ArrowLeft'?-1:1);
  if(document.activeElement.matches('[data-id]'))document.querySelector('[data-id="'+current+'"]').focus();
});
function start(){
  const id=location.hash.slice(1);
  if(byId(id))choose(id);
  else{group=id==='approved';draw()}
}
window.addEventListener('hashchange',start);
start();
