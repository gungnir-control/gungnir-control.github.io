// One mark per ball start or step height. Trials are parameter sweeps, not probabilities.
const renderTrials = (() => {
  const view = $('#trial-view'), grid = $('#trial-grid'), readout = $('#trial-readout');
  const modes = $$('#terrain-mode button');
  let terrain='stairs';
  const selected={kick:12,single:7,stairs:2};
  function show(key){
    const kick=key==='kick';
    view.hidden=!kick && key!=='stairs';
    if(view.hidden)return;
    const kind=kick?'kick':terrain, rows=ankleTrials[kind];
    $('#terrain-mode').hidden=kick;
    modes.forEach((b,i)=>{
      const active=terrain===(i?'stairs':'single');
      b.classList.toggle('active',active);
      b.setAttribute('aria-pressed',String(active));
    });
    $('#trial-question').textContent=kick
      ?tr('What changes with a 1 cm shift?', '起点偏 1 厘米会怎样？')
      :tr('How high can G1 step?', '台阶多高，G1 还能登上去？');
    $('#trial-intro').textContent=kick
      ?tr('We kept the commands fixed and shifted the ball’s starting point in 1 cm increments. Six of 25 starts met the criteria for trapping, kicking forward and staying upright. The centre is the filmed run.',
          '固定指令，每次把来球起点移动 1 厘米。25 个起点中，6 个满足踩停、向前回踢和保持站立等筛选条件。中心格对应影片中的一轮。')
      :kind==='single'
      ?tr('Each height was tested at seven starting distances. G1 cleared 16 cm once. No higher step passed all checks in this sweep.',
          '每个高度测试 7 个起步距离。16 厘米的台阶有 1 组通过，更高台阶在这组测试中均未通过。')
      :tr('Each bar represents 12 combinations of tread depth and starting distance. One trial cleared three 8 cm steps. None cleared three 10 or 12 cm steps.',
          '每级高度对应 12 种踏面深度与起步距离组合。每级 8 厘米时有 1 组通过，10 和 12 厘米均未通过。');
    $('#trial-note-text').textContent=kick
      ?tr('The policy receives no ball state. Commands were timed in advance and the simulated soles have extra collision boxes for ball contact only.',
          '策略不接收球的位置或速度。指令时序预先编排，鞋底增加了只与球接触的碰撞盒。')
      :tr('These two sets cover 165 of 345 trials. Passing requires contact on each level, both feet on the final surface and a stable upright finish. The policy receives no terrain map.',
          '这两组共 165 轮，完整地形测试共 345 轮。通过要求包括逐级接触、双脚登上终点平面、末段站稳且骨盆高度达标。策略不接收地形图。');
    $('#trial-axis').textContent=kick
      ?tr('Select a starting offset · X →  Y ↑  (cm)','点选起点偏移量 · X →  Y ↑  (cm)')
      :tr('Select a step height (cm) to see the pass count','点选每级高度（厘米）查看通过组数');
    grid.className=kick?'ball-grid':'height-grid';
    grid.style.setProperty('--cols',kick?5:rows.length);
    const signed=n=>n>0?'+'+n:String(n);
    const describe=([x,y,p])=>kick
      ?'X '+signed(x)+' cm  ·  Y '+signed(y)+' cm  ·  '+(p?tr('Pass','通过'):tr('Miss','未通过'))
      :(kind==='stairs'?'3 × ':'')+x+' cm  ·  '+y+' / '+p+tr(' passed',' 组通过');
    const buttons=rows.map((row,i)=>{
      const b=document.createElement('button');
      b.type='button';b.setAttribute('aria-label',describe(row));b.title=describe(row);
      if(kick){
        b.className=row[2]?'passed':'missed';
        b.textContent=row[2]?'✓':'–';
        if(i===12)b.classList.add('origin');
      }else{
        const bar=document.createElement('span');
        bar.style.height=(152*row[1]/row[2])+'px';
        b.append(bar,document.createTextNode(row[0]));
      }
      b.onclick=()=>select(i);
      return b;
    });
    function select(i){
      selected[kind]=i;
      buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
      readout.textContent=describe(rows[i]);
    }
    grid.replaceChildren(...buttons);
    select(selected[kind]);
  }
  modes.forEach((b,i)=>b.onclick=()=>{terrain=i?'stairs':'single';show('stairs')});
  return show;
})();
