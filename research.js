(() => {
  const lab=$('#lab'), file=location.protocol==='file:';
  const kitchenURL=()=> './kitchen/index.html?lang='+tr('en','zh');
  const select=(buttons,selected)=>buttons.forEach(b=>{
    b.classList.toggle('active',b===selected);
    b.setAttribute('aria-pressed',String(b===selected));
  });
  const views=$$('#views button');
  views.forEach(b=>b.onclick=()=>{
    select(views,b);
    $('#preview').src='./kitchen/'+b.dataset.view+'.webp';
  });
  function closeLab(){
    lab.querySelector('iframe')?.remove();
    sync();
  }
  lab.querySelector('button').onclick=()=>lab.close();
  lab.onclose=closeLab;
  lab.onclick=e=>{if(e.target===lab)lab.close()};
  $$('[data-launch]').forEach(b=>b.onclick=()=>{
    if(file)return;
    const frame=document.createElement('iframe');
    const drawing=b.dataset.launch==='draw';
    lab.querySelector('.dialoghead span').textContent=drawing?'Gungnir · MuJoCo Live':'Gungnir · RoboCasa9';
    frame.title=drawing?tr('Draw with G1','与 G1 一起画'):tr('Gungnir kitchen controls','Gungnir 厨房操控台');
    frame.allow='fullscreen';
    frame.src=drawing?'./draw.html?lang='+tr('en','zh'):kitchenURL()+'&launch='+b.dataset.launch;
    frame.onload=()=>{if(lab.open)frame.focus()};
    lab.showModal();sync();lab.append(frame);
  });
  const thresholds=$$('#tolerance button');
  let tolerance=10;
  function compare(){
    select(thresholds,thresholds.find(b=>parseInt(b.textContent)===tolerance));
    $('#limit').textContent='≤ '+tolerance+' cm';
    const labels={
      sl:tr('Gungnir · Onboard','Gungnir · 本体感知'),
      wa:'Gungnir · WA',
      wxyz:tr('SteerWBC · Fixed rotation · WA','SteerWBC · 固定朝向 · WA'),
      wpose:tr('SteerWBC · Wrist pose · WA','SteerWBC · 腕部位姿 · WA'),
      sixw:tr('SteerWBC · Six poses · WA','SteerWBC · 六个位姿 · WA')
    };
    $('#accuracy tbody').replaceChildren(...Object.entries(outsideFrames).map(([id,row])=>{
      const r=document.createElement('tr'), pct=row['within'+tolerance];
      r.insertCell().textContent=labels[id];
      r.insertCell().textContent=row.mean_cm.toFixed(2);
      r.insertCell().textContent=row.p95_cm.toFixed(2);
      const cell=r.insertCell();
      cell.style.setProperty('--pct',pct+'%');
      cell.textContent=pct.toFixed(2)+'%';
      return r;
    }));
  }
  thresholds.forEach(b=>b.onclick=()=>{tolerance=parseInt(b.textContent);compare()});
  function translateResearch(){
    $('#detached').href=kitchenURL();
    if(file){
      $('[data-launch=draw]').hidden=true;
      $('#draw-note').textContent=tr('Serve the site over HTTP or HTTPS for MuJoCo Live.','通过 HTTP 或 HTTPS 打开网站即可体验实时书写。');
      $('#detached').hidden=true;
      $('.start-lab').hidden=true;
      $('#loading-note').textContent=tr('Local file preview. For live control, serve the site folder over HTTP or HTTPS. The kitchen film plays here.','本地文件预览可播放厨房剪辑。实时操控需要通过 HTTP 或 HTTPS 打开网页，可运行工程中的 preview.py。');
    }
    compare();
  }
  document.addEventListener('translation',translateResearch);
  translateResearch();
})();
