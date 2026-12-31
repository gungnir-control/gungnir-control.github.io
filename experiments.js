(() => {
  const buttons=$$('#bench-groups button');
  const clips=[9050,5050,4000], frames=[1962479,1251161,711318];
  const sensing=$$('#bench-sensing button');
  let index=0, wa=true;
  function render(){
    const rows=benchmark[index], ours=rows.find(r=>r[0]===(wa?'Gungnir fix81 WA':'Gungnir fix81'));
    sensing.forEach((b,i)=>{
      b.classList.toggle('active',Number(wa)===i);
      b.setAttribute('aria-pressed',String(Number(wa)===i));
    });
    const commands={'Wrist + ankle adapter':'腕或踝适配器','Ankle adapter':'踝部适配器','Full body':'全身参考','Six poses':'六个位姿','Wrist pose':'腕部位姿','Fixed wrist rot.':'固定腕部朝向','One XYZ':'单个 XYZ','Wrist adapter':'腕部适配器','Ankle pose':'踝部位姿','Pelvis + feet':'骨盆与双足'};
    buttons.forEach((button,i)=>{
      button.classList.toggle('active',index===i);
      button.setAttribute('aria-pressed',String(index===i));
    });
    $('#bench-count').textContent=clips[index].toLocaleString('en')+tr(' clips · ',' 段 · ')+frames[index].toLocaleString('en')+tr(' scheduled frames',' 个计划帧');
    const metrics=[[ours[5]+' cm',tr('Mean world error','平均世界坐标误差')],[ours[6]+' cm',tr('95th percentile','第 95 百分位误差')],[ours[11]+'%',tr('All frames within 10 cm','全部计划帧中误差 ≤ 10 cm')]];
    $('.bench-summary').replaceChildren(...metrics.map(([value,label])=>{
      const line=document.createElement('div'), b=document.createElement('strong');
      b.textContent=value;line.append(b,label);return line;
    }));
    $('#bench-table tbody').replaceChildren(...rows.map(row=>{
      const r=document.createElement('tr');
      r.classList.toggle('selected',row===ours);
      for(const col of [0,1,2,5,6,7,8,9,10,11]){
        const cell=r.insertCell(), value=(col===0 && row[0]==='Gungnir fix81')?tr('Gungnir fix81 · Prop.','Gungnir fix81 · 本体'):row[col];
        cell.textContent=col===1&&zh?commands[value]||value:value+(col===2||col>=7?'%':'');
      }
      return r;
    }));
  }
  sensing.forEach((b,i)=>b.onclick=()=>{wa=Boolean(i);render()});
  buttons.forEach((b,i)=>b.onclick=()=>{index=i;render()});
  document.addEventListener('translation',render);
  render();
})();
