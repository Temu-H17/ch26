'use strict';
// A level name and its points share 226 px in the card's legend. Long names get a slightly smaller type.
function legendSize(ctx,name,points){
  const width=(text,px,weight)=>{ctx.font=weight+' '+px+'px Inter,system-ui,sans-serif';return ctx.measureText(text).width};
  let px=25;
  while(px>20&&width(name,px,680)+width(points,20,520)>226)px--;
  return px;
}
// Render directly from the current data so the saved card always shows the full country.
async function postcard(record){
  const words=T;
  const items=DESC.map(l=>({name:l.name,value:l.value,color:l.color,points:pointText(l.value)}));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1200;
  const ctx=canvas.getContext('2d'),ink='#132a44',muted='#475f76';
  const {points,visited,pct,counts}=total(record);
  function label(text,x,y,px,weight=600,color=ink,align='left'){
    ctx.fillStyle=color;ctx.font=weight+' '+px+'px Inter,system-ui,sans-serif';
    ctx.textAlign=align;ctx.fillText(text,x,y);return ctx.measureText(text).width;
  }
  function rect(x,y,w,h,r,color){
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);
    ctx.fillStyle=color;ctx.fill();
  }
  await document.fonts.ready;
  const logo=$('h1 img');
  try{await logo.decode()}catch{}
  rect(0,0,1200,1200,0,'#ffffff');
  if(logo.naturalWidth)ctx.drawImage(logo,58,42,58,58);
  label('CH26',131,86,43,810);
  label(words.shareTitle,1142,84,34,650,ink,'right');
  rect(58,130,1084,2,0,'#e1e6eb');
  function metric(name,n,max,x,colour){
    label(name,x,184,29,590,muted);
    const w=label(String(n),x-3,274,88,755,colour);
    label('/ '+max,x+w+15,272,37,530,muted);
  }
  metric(words.cantons,visited,26,59,'#d72831');
  rect(601,157,2,119,0,'#e1e6eb');
  metric(words.score,points,MAX_POINTS,668,ink);
  for(let i=0;i<CANTONS.length;i++){
    rect(60+i*37,307,30,12,3,i<visited?'#eb3035':'#e2e8ee');
  }
  label(pct+'%',1140,324,30,650,muted,'right');
  ctx.save();ctx.translate(150,349);ctx.scale(.9,.9);
  ctx.lineJoin='round';
  for(const c of CANTONS){
    const path=new Path2D(SWITZERLAND.states[c.code].d);
    ctx.fillStyle=LEVELS[record[c.code]].color;ctx.fill(path,'evenodd');
    ctx.lineWidth=3;ctx.strokeStyle='#ffffff';ctx.stroke(path);
  }
  ctx.strokeStyle='#b2c3d3';ctx.lineWidth=1.4;ctx.stroke(new Path2D(SWITZERLAND.border));
  const water=new Path2D(SWITZERLAND.water);ctx.fillStyle='#b7dcf0';ctx.fill(water,'evenodd');
  ctx.strokeStyle='white';ctx.lineWidth=1;ctx.stroke(water);
  for(const c of CANTONS){
    if(c.leader){
      ctx.beginPath();ctx.moveTo(c.x+7,c.y+12);ctx.lineTo(...c.leader);ctx.strokeStyle='#7d8fa3';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=LEVELS[record[c.code]].color;ctx.beginPath();ctx.arc(...c.leader,6,0,2*Math.PI);ctx.fill();
    }
    ctx.font='760 24px Inter,sans-serif';ctx.textAlign='center';ctx.strokeStyle='#ffffffc9';ctx.lineWidth=4;ctx.strokeText(c.code,c.x,c.y+8);
    ctx.fillStyle=ink;ctx.fillText(c.code,c.x,c.y+8);
  }
  ctx.restore();
  // Seven levels in three rows of three: highest first, "never" alone at the end.
  rect(55,966,1090,2,0,'#d7e3ec');
  items.forEach((l,i)=>{
    const x=66+i%3*373,y=988+Math.floor(i/3)*54;
    rect(x,y,30,30,8,l.color);
    label(l.name,x+40,y+24,legendSize(ctx,l.name,l.points),680);
    label(l.points,x+280,y+23,20,520,muted,'right');
    label(String(counts[l.value]),x+330,y+25,29,740,ink,'right');
  });
  label(words.question,65,1181,20,580,muted);
  label('©swisstopo',1140,1181,19,510,'#697b90','right');
  return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Cannot encode image')),'image/png'));
}
function resultText(record){
  const {points,visited,pct,counts}=total(record);
  return T.shareTitle+' · '+countText(visited+' / 26')+' ('+pct+'%) · '+pointText(points+' / '+MAX_POINTS)+'\n'+
    DESC.map(l=>l.name+' '+counts[l.value]).join(' · ')+'\n'+T.question+' #CH26';
}
$('#share').onclick=async()=>{
  const snapshot={...records},summary=resultText(snapshot);
  displayModal(T.shareTitle,
    '<div id="share-preview"><span>'+T.making+'</span></div>'+
    '<div class="button-row"><button class="secondary" id="copy-result">'+icon('Copy')+T.copyText+'</button><button class="primary" id="download" disabled>'+icon('Download')+T.saveImage+'</button></div>'+
    '<button class="primary block" id="send" hidden>'+icon('Share2')+T.shareImage+'</button><p id="share-alert" role="status" class="share-error" hidden></p>','share-modal');
  const preview=$('#share-preview'),download=$('#download'),share=$('#send'),alert=$('#share-alert');
  $('#copy-result').onclick=e=>copyText(summary,e.currentTarget);
  try{
    const blob=await postcard(snapshot);
    if(!modal.open||!preview.isConnected)return;
    const url=URL.createObjectURL(blob),filename='CH26-'+total(snapshot).points+'.png';
    const img=new Image();img.src=url;img.alt=T.map+' · '+summary;preview.replaceChildren(img);
    modal.addEventListener('close',()=>{setTimeout(()=>URL.revokeObjectURL(url),15000)},{once:true});
    download.disabled=false;
    if(mobileHost.native){
      if(mobileHost.os==='ios')download.innerHTML=icon('Download')+T.saveFile;
      download.onclick=()=>mobileHost.sendImage('export',blob);
      share.hidden=false;share.onclick=()=>mobileHost.sendImage('share',blob);
      return;
    }
    download.onclick=()=>{
      const link=document.createElement('a');link.href=url;link.download=filename;modal.append(link);link.click();link.remove();
    };
    if(typeof File==='function'&&typeof navigator.canShare==='function'){
      const files=[new File([blob],filename,{type:'image/png'})];
      if(navigator.canShare({files})){
        share.hidden=false;
        share.onclick=async()=>{
          try{await navigator.share({title:'CH26',files})}
          catch(e){if(e.name!=='AbortError'){alert.hidden=false;alert.textContent=T.shareError}}
        };
      }
    }
  }catch{
    if(download.disabled){preview.querySelector('span').textContent=T.renderError}
  }
};
