(() => {
  'use strict';
  const {width, height, names, reasons, createReview} = FacadeReview;
  const review = createReview(hall);
  const initial = review.summary();
  const byId = id => document.getElementById(id);
  const choices = [...document.querySelectorAll('.actions button')];
  const colors = {approved:'#006751', unknown:'#865200', excluded:'#a4331d', ai:'#203746'};
  const focusColor = '#164ed6';
  const first = '003';
  let selected = first;

  function shape(parent, type, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', type);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }

  function polygon(svg, d, key, attrs) {
    return shape(svg, 'polygon', {points:d[key].map(p => p.join(',')).join(' '),
      fill:'none', 'vector-effect':'non-scaling-stroke', ...attrs, 'data-id':d.id});
  }

  function highlight(svg, d, key) {
    polygon(svg, d, key, {stroke:'white', 'stroke-width':5, 'pointer-events':'none'});
    polygon(svg, d, key, {stroke:focusColor, 'stroke-width':2.8, fill:focusColor, 'fill-opacity':0.10, 'pointer-events':'none'});
  }

  // 넓은 후보를 먼저 그려 안쪽의 작은 후보도 선택할 수 있게 한다.
  const areaOf = ({box:[x,y,r,b]}) => (r-x)*(b-y);
  const ordered = [...hall].sort((a,b) => areaOf(b) - areaOf(a));
  function badge(svg, d, state) {
    const [x,y,r,b] = d.box;
    const small = svg.clientWidth < 260;
    const w = small ? 138 : 111, h = small ? 88 : 69;
    const cx = Math.max(w/2,Math.min(width-w/2,(x+r)/2));
    const cy = y + (b-y)*(d.id === '001' ? .46 : d.id === '003' ? .72 : .56);
    const g = shape(svg,'g',{'data-id':d.id, transform:'translate('+cx+' '+cy+')'});
    shape(g,'rect',{x:-w/2,y:-h/2,width:w,height:h,rx:7,fill:d.id === selected ? focusColor : colors[state],
      stroke:'white','stroke-width':3});
    shape(g,'text',{'text-anchor':'middle', y:h*.23, fill:'white','font-size':h*.69,
      'font-family':'Pretendard,sans-serif', 'font-weight':700},d.id);
  }

  function elevation(svg, after, evidence) {
    svg.replaceChildren();
    const current = d => after ? review.stateOf(d) : 'ai';
    for (const d of ordered) {
      const state = current(d);
      const dash = {approved:'none', unknown:'7 4', excluded:'2 4', ai:'none'}[state];
      const adopted = state === 'approved';
      polygon(svg,d,'photo',{fill:adopted ? '#00deb0' : colors[state],
        'fill-opacity':adopted ? .52 : state === 'unknown' ? .11 : .035,
        stroke:adopted ? '#18e8bb' : state === 'unknown' ? '#ffc45c' : state === 'excluded' ? '#dc4826' : '#d9f6ff',
        'stroke-width':adopted ? 2.4 : 1.6, 'stroke-dasharray':dash});
    }
    highlight(svg,evidence.d,'photo');
    if (after && evidence.overlaps.length) {
      const pattern = shape(shape(svg,'defs',{}),'pattern',
        {id:'hatch',patternUnits:'userSpaceOnUse',width:30,height:30,patternTransform:'rotate(42)'});
      shape(pattern,'rect',{width:14,height:30,fill:'white','fill-opacity':.78});
      shape(pattern,'rect',{width:8,height:30,fill:'#283d91'});
      for (const {box:[x,y,r,b]} of evidence.overlaps) {
        shape(svg,'rect',{x,y,width:r-x,height:b-y,fill:'url(#hatch)','pointer-events':'none'});
      }
    }
    for (const d of hall) badge(svg,d,current(d));
    svg.setAttribute('aria-label',(after?'검토 후':'검토 전')+' 입면, 선택 '+selected+'번');
  }

  function projections(summary,d) {
    for (const key of ['source','model']) {
      const svg = byId(key);
      svg.replaceChildren();
      svg.setAttribute('aria-label',(key === 'source' ? '투시 도해' : '모델 투영도')+'의 '+d.id+'번 위치');
      if (key === 'model') {
        for (const other of ordered) polygon(svg,other,key,{fill:'#405663','fill-opacity':.10,stroke:'#61737c','stroke-width':1});
      }
      for (const accepted of summary.approved) {
        polygon(svg,accepted,key,{fill:'#00cf99','fill-opacity':.55,stroke:'#005d45','stroke-width':1.6});
      }
      highlight(svg,d,key);
    }
  }

  function leader() {
    const svg = byId('leader');
    const frame = svg.getBoundingClientRect();
    const plan = byId('after').getBoundingClientRect();
    const note = byId('explanation').getBoundingClientRect();
    const [x,y,r,b] = review.evidence(selected).d.box;
    const sx = plan.left-frame.left + (x+r)/2/width * plan.width;
    const sy = plan.top-frame.top + (y+(b-y)*.35)/height * plan.height;
    const tx = note.left-frame.left + 1.5, ty = note.top-frame.top + 14;
    // 좁은 화면에서는 번호를 가리지 않도록 두 입면 사이 여백으로 선을 내린다.
    const gutter = (plan.left + byId('before').getBoundingClientRect().right)/2 - frame.left;
    const below = plan.bottom-frame.top+10;
    const turn = note.left > plan.right ? (plan.right-frame.left+16)+','+sy+' '+(tx-16)+','+ty :
      gutter+','+sy+' '+gutter+','+below+' '+tx+','+below;
    const points = sx+','+sy+' '+turn+' '+tx+','+ty;
    svg.replaceChildren();
    for (const [stroke,size] of [['white',4],[focusColor,2]]) {
      shape(svg,'polyline',{points,stroke,fill:'none','stroke-width':size});
    }
    shape(svg,'circle',{cx:sx,cy:sy,r:5,fill:focusColor,stroke:'white','stroke-width':2});
  }

  const tabs = hall.map(d => {
    const button = document.createElement('button');
    button.onclick = () => select(d.id);
    button.dataset.id = d.id;
    byId('tabs').append(button);
    return button;
  });

  function render() {
    const info = review.evidence(selected);
    const {d,overlaps,opaque} = info;
    const sum = review.summary();
    const state = review.stateOf(d);
    const changed = sum.changed > 0;
    byId('total').textContent = '모델 반영 대상 '+sum.counts.approved+'개';
    byId('ids').textContent = sum.approved.map(item => item.id).join(' · ') || '없음';
    byId('area').textContent = sum.percent.toFixed(2)+'%';
    byId('mode').textContent = changed ? '내 판단 '+sum.changed+'개 변경 · 발표 기록 '+initial.percent.toFixed(2)+'%' : '발표용 기록';
    byId('afterTitle').textContent = changed ? '내 판단' : '발표용 기록';
    byId('counts').replaceChildren();
    for (const [code,name] of Object.entries(names)) {
      const span = document.createElement('span');
      span.dataset.state = code;
      span.textContent = name+' '+sum.counts[code]+'개';
      byId('counts').append(span);
    }
    byId('record').textContent = selected+'번 · 발표 기록 '+names[d.state];
    byId('reason').textContent = reasons[selected];
    const target = opaque ? '도해의 불투명 패널' : '발표 때 채택한 '+overlaps.map(t => t.id+'번').join('·');
    byId('overlap').textContent = overlaps.length ?
      '빗금은 '+selected+'번 면적 중 '+target+'과 겹치는 '+info.percent.toFixed(2)+'%입니다.' : '';
    byId('decision').textContent = selected+'번 판단 · '+names[state]+(state === d.state ? ' (기록과 같음)' : ' (내가 변경함)');
    for (const button of choices) button.setAttribute('aria-pressed',button.dataset.state === state);
    tabs.forEach((button,i) => {
      const other = hall[i], value = review.stateOf(other);
      button.dataset.state = value;
      button.setAttribute('aria-pressed',other.id === selected);
      const label = document.createElement('span');
      label.textContent = names[value]+(value !== other.state ? '*' : '');
      button.replaceChildren(other.id,label);
      button.setAttribute('aria-label',other.id+'번 '+names[value]+(value !== other.state ? ' 변경됨' : ''));
    });
    byId('trace').textContent = selected+'번 · '+names[state]+' · '+(state === 'approved'?'모델 반영 대상':'모델 전달 안 함');
    byId('size').textContent = '입면 이미지 대비 폭 '+info.widthPct.toFixed(2)+'% · 높이 '+info.heightPct.toFixed(2)+'% (실측 길이 아님)';
    byId('original').textContent = selected+'번 탐지 분류 “'+d.label+'” · '+d.reason;
    byId('calc').textContent = '현재 채택 합집합 '+sum.area.toFixed(3)+' px² ÷ 입면 전체 '+width+' × '+height+' px = '+sum.percent.toFixed(4)+'%';
    elevation(byId('before'),false,info);
    elevation(byId('after'),true,info);
    projections(sum,d);
    leader();
  }

  function select(id) {
    selected = id;
    render();
  }
  for (const button of choices) button.onclick = () => { review.decide(selected, button.dataset.state); render(); };
  byId('reset').onclick = () => { review.reset(); select(first); };
  for (const id of ['before','after']) byId(id).onclick = e => {
    const item = e.target.closest('[data-id]');
    if (item) select(item.dataset.id);
  };
  document.addEventListener('keydown',e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const i = hall.findIndex(d => d.id === selected);
    const next = (i + (e.key === 'ArrowLeft' ? -1 : 1) + hall.length) % hall.length;
    select(hall[next].id);
    if (tabs.includes(document.activeElement)) tabs[next].focus();
  });
  for (const id of ['modelBefore','modelAfter']) {
    polygon(byId(id), hall.find(d => d.id === '004'), 'model', {stroke:focusColor,'stroke-width':2,'stroke-dasharray':'6 4'});
  }
  render();
  window.addEventListener('resize',render);
  if (typeof ResizeObserver === 'function') new ResizeObserver(leader).observe(document.querySelector('.desk'));
})();
