(() => {
  'use strict';
  const width = 1206, height = 1280;
  const names = {approved: '채택', unknown: '보류', excluded: '제외'};

  // facade.svg의 porcelain 패널을 입면 안으로 자른 도해 범위.
  const panels = [[96, 289], [369, 556], [644, 830], [922, 1108]]
    .map(([left, right]) => [left, 0, right, height]);

  // 원본 review.js에는 기존 화면 조작 코드도 있어 설명만 옮긴다.
  // check.mjs가 koreanReasons의 모든 문장을 원본과 대조한다.
  const reasons = {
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

  function intersect(a, b) {
    const left = Math.max(a[0], b[0]), right = Math.min(a[2], b[2]);
    const top = Math.max(a[1], b[1]), bottom = Math.min(a[3], b[3]);
    return left < right && top < bottom ? [left, top, right, bottom] : null;
  }

  // x 경계 사이마다 활성 y 구간을 병합한다. 좌표는 끝까지 반올림하지 않는다.
  function unionArea(boxes) {
    const edges = [...new Set(boxes.flatMap(b => [b[0], b[2]]))].sort((a,b) => a-b);
    let area = 0;
    for (let i = 1; i < edges.length; i++) {
      const left = edges[i-1], right = edges[i];
      const active = boxes.filter(b => b[0] < right && b[2] > left)
        .sort((a,b) => a[1] - b[1]);
      let end = -Infinity;
      for (const [,top,,bottom] of active) {
        area += (right-left) * Math.max(0, bottom - Math.max(top, end));
        end = Math.max(end, bottom);
      }
    }
    return area;
  }

  function createReview(records) {
    const changes = new Map();
    const stateOf = d => changes.get(d.id) ?? d.state;
    const get = id => {
      const d = records.find(item => item.id === id);
      if (!d) throw new RangeError('후보 번호 오류');
      return d;
    };
    function decide(id, state) {
      const d = get(id);
      if (!Object.hasOwn(names, state)) throw new RangeError('판단 오류');
      if (state === d.state) changes.delete(id);
      else changes.set(id, state);
    }
    function summary() {
      const counts = {approved: 0, unknown: 0, excluded: 0};
      for (const d of records) counts[stateOf(d)]++;
      const approved = records.filter(d => stateOf(d) === 'approved');
      const area = unionArea(approved.map(d => d.box));
      return {counts, approved, area, percent: area / (width * height) * 100, changed: changes.size};
    }
    // 발표 근거는 사용자의 변경과 분리한다. 패널은 재구성 도해의 좌표만 쓴다.
    function evidence(id) {
      const d = get(id);
      const [x,y,r,b] = d.box;
      const opaque = d.state === 'excluded';
      const targets = opaque ? panels.map(box => ({box})) :
        records.filter(other => other.state === 'approved' && other.id !== id);
      const overlaps = targets.map(t => ({id: t.id, box: intersect(d.box, t.box)}))
        .filter(t => t.box);
      const percent = 100 * unionArea(overlaps.map(t => t.box)) / ((r-x)*(b-y));
      return {d, opaque, overlaps, percent, widthPct: (r-x)/width*100, heightPct: (b-y)/height*100};
    }
    return {stateOf, decide, summary, evidence, reset: () => changes.clear()};
  }

  globalThis.FacadeReview = {width, height, names, panels, reasons, intersect, unionArea, createReview};
})();
