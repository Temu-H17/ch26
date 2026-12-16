'use strict';
const $=q=>document.querySelector(q);
const $$=q=>Array.from(document.querySelectorAll(q));
const small=window.matchMedia('(max-width:840px)');
const icon=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+SYMBOLS[name]+'</svg>';
const crest=code=>'./flags/'+code.toLowerCase()+'.svg';
const symbol=l=>'<span class="symbol" style="background:'+l.color+';color:'+(l.value?'white':l.ink)+'">'+icon(l.icon)+'</span>';
const names=c=>'<span class="names"><strong class="'+(titleOf(c).length>19?'long':'')+'">'+titleOf(c)+'</strong><small>'+c.code+' · '+centerOf(c)+'</small></span>';
const closeButton=()=>'<button class="close" aria-label="'+T.close+'">'+icon('X')+'</button>';
$$('i[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
// v2 holds the seven levels of 2.4 (0 to 6). v1 holds the six levels of 2.3 and earlier and is kept as it was.
const KEY='swiss-canton-log:v2',OLD_KEY='swiss-canton-log:v1';
const blank=()=>Object.fromEntries(CANTONS.map(c=>[c.code,0]));
const within=(s,top)=>s&&typeof s==='object'&&CANTONS.every(({code})=>Number.isInteger(s[code])&&s[code]>=0&&s[code]<=top);
const valid=s=>within(s,TOP);
const clean=s=>Object.fromEntries(CANTONS.map(c=>[c.code,s[c.code]]));
const upgrade=s=>Object.fromEntries(CANTONS.map(c=>[c.code,FROM_SIX[s[c.code]]]));
const historyStack=[];
let records=blank(),active=null,filter=null,mode='map',toastTimer,saveWarning=false,editorTrigger=null;
const noticeSave=()=>{
  saveWarning=true;
  const el=$('#save-status');
  el.classList.add('warn');el.innerHTML=icon('TriangleAlert')+T.unsaved;
};
function clearWarning(){
  if(!saveWarning)return;
  saveWarning=false;
  $('#save-status').classList.remove('warn');
  $('#save-status').innerHTML=icon('CircleCheck')+'<span data-text="saved">'+T.saved+'</span>';
}
try{
  const stored=mobileHost.read(KEY);
  if(stored!==null){
    const data=JSON.parse(stored);
    if(valid(data)) records=clean(data);else noticeSave();
  }else{
    // First start after 2.3: move the six-level record to the seven-level scale once.
    const old=mobileHost.readLegacy(OLD_KEY);
    if(old!==null){
      const data=JSON.parse(old);
      if(within(data,5)){records=upgrade(data);mobileHost.write(KEY,records)}else noticeSave();
    }
  }
}catch{noticeSave()}
function total(r=records){
  const counts=Array(LEVELS.length).fill(0);
  let points=0;
  for(const {code} of CANTONS){points+=r[code];counts[r[code]]++}
  const visited=26-counts[0];
  return {counts,points,visited,pct:Math.round(visited/26*100)};
}
function toast(message,undoable=false){
  clearTimeout(toastTimer);
  const el=$('#toast');
  el.innerHTML=icon('CircleCheck')+'<span></span>'+(undoable?'<button>'+T.undo+'</button>':'');
  el.querySelector('span').textContent=message;
  if(undoable)el.querySelector('button').onclick=typeof undoable==='function'?undoable:undo;
  el.hidden=false;
  toastTimer=setTimeout(()=>el.hidden=true,undoable?4200:2600);
}
function setRecords(next,message,addHistory=true){
  if(!valid(next))return;
  if(CANTONS.every(c=>next[c.code]===records[c.code])){toast(T.same);return}
  if(addHistory){historyStack.push({...records});if(historyStack.length>100)historyStack.shift()}
  records=clean(next);
  try{
    mobileHost.write(KEY,records);
    clearWarning();
  }catch{noticeSave()}
  render();
  toast(message+(saveWarning?' · '+T.temporary:''),addHistory);
}
function undo(){
  if(!historyStack.length)return;
  closeEditor(false);setRecords(historyStack.pop(),T.undone,false);
}
window.addEventListener('storage',e=>{
  if(e.key!==KEY)return;
  try{
    const next=e.newValue===null?blank():JSON.parse(e.newValue);
    if(valid(next)){
      closeEditor(false);if($('#modal').open)$('#modal').close();
      records=clean(next);historyStack.length=0;render();toast(T.updated);
    }
  }catch{}
});

const map=$('#map'),stage=$('#map-stage');
let scale=1,offsetX=0,offsetY=0,hovered=null,compactMarkers=false;
function initMap(){
  map.innerHTML='<g id="zoom-layer"><g id="land">'+CANTONS.map(c=>
    '<path role="button" tabindex="0" class="region" data-code="'+c.code+'" id="area-'+c.code+'" d="'+SWITZERLAND.states[c.code].d+'" fill-rule="evenodd"/>'
  ).join('')+'</g><path class="edge" pointer-events="none" d="'+SWITZERLAND.border+'"/><path d="'+SWITZERLAND.water+'" fill-rule="evenodd" fill="#b5d9f0" stroke="#fcfdff" stroke-width="1.05" pointer-events="none"/><path id="emphasis" visibility="hidden"/><g id="markers" aria-hidden="true">'+
    CANTONS.map(c=>{
      const line=c.leader?'<path class="stem" d="M0,15 L'+(c.leader[0]-c.x)+','+(c.leader[1]-c.y)+'"/><circle cx="'+(c.leader[0]-c.x)+'" cy="'+(c.leader[1]-c.y)+'" r="3" fill="#8598ad"/>':'';
      return '<g class="marker" data-code="'+c.code+'" id="badge-'+c.code+'" transform="translate('+c.x+' '+c.y+')">'+line+'<g class="label"><rect x="-23" y="-31" width="46" height="62" rx="8" class="hit"/><image href="'+crest(c.code)+'" x="-14" y="-27" width="28" height="34" preserveAspectRatio="xMidYMid meet"/><text x="0" y="28" text-anchor="middle">'+c.code+'</text></g></g>'
    }).join('')+'</g></g>';
}
const bounds=(x,a,b)=>Math.min(Math.max(x,a),b);
function paintView(){
  const base=map.getBoundingClientRect();if(!base.width)return;
  const unit=Math.min(base.width/1090,base.height/715);
  const dx=Math.max(0,545*scale-base.width/(2*unit)),dy=Math.max(0,357.5*scale-base.height/(2*unit));
  offsetX=bounds(offsetX,-dx,dx);offsetY=bounds(offsetY,-dy,dy);
  $('#zoom-layer').setAttribute('transform','translate('+(500+offsetX)+' '+(318.5+offsetY)+') scale('+scale+') translate(-500 -318.5)');
  stage.classList.toggle('magnified',scale>1.005);
  $('#zoomout').disabled=scale<=1.005;$('#zoomin').disabled=scale>=3.99;
  const compact=unit*scale<.461;
  if(compact!==compactMarkers){
    compactMarkers=compact;map.classList.toggle('compact',compact);
  }
  const m=compact?Math.min(1.18,.4/(unit*scale)):bounds(.74/(unit*scale),.55,1.04);
  $$('.label').forEach(el=>el.setAttribute('transform','scale('+m+')'));
}
function zoomTo(k,px=0,py=0){
  const next=bounds(k,1,4);
  offsetX=px-(px-offsetX)*next/scale;offsetY=py-(py-offsetY)*next/scale;
  scale=next;paintView();clearHover();
}
$('#zoomin').onclick=()=>zoomTo(scale*1.5);
$('#zoomout').onclick=()=>zoomTo(scale/1.5);
$('#fit').onclick=()=>zoomTo(1);
function codeFor(target){return target.closest('[data-code]')?.dataset.code}
function emphasize(){
  const code=hovered||active;
  const layer=$('#emphasis');
  layer.setAttribute('visibility',code?'visible':'hidden');
  if(code)layer.setAttribute('d',SWITZERLAND.states[code].d);
  layer.classList.toggle('picked',!!code&&active===code);
}
function clearHover(){hovered=null;$('#map-tip').hidden=true;emphasize()}
function tooltip(code,clientX,clientY){
  const box=stage.getBoundingClientRect(),tip=$('#map-tip');
  if(!code){clearHover();return}
  if(hovered!==code){
    hovered=code;emphasize();
    tip.innerHTML=titleOf(BY_CODE[code])+'<small>'+LEVELS[records[code]].name+' · '+pointText(records[code])+'</small>';
    tip.hidden=false;
  }
  const left=bounds(clientX-box.left-tip.offsetWidth/2,9,box.width-tip.offsetWidth-9);
  let top=clientY-box.top-tip.offsetHeight-21;
  if(top<5)top=clientY-box.top+21;
  tip.style.left=left+'px';tip.style.top=top+'px';
}
const pointers=new Map();
let gesture=null,ignoreClickUntil=0;
function twoTouches(){
  const [a,b]=[...pointers.values()];
  return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1]))};
}
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===1)gesture={x:e.clientX,y:e.clientY,sx:offsetX,sy:offsetY,moved:false};
  if(pointers.size===2){
    gesture={...twoTouches(),sx:offsetX,sy:offsetY,scale,moved:true};
    for(const id of pointers.keys())stage.setPointerCapture(id);
    clearHover();
  }
});
stage.addEventListener('pointermove',e=>{
  if(pointers.has(e.pointerId)&&gesture){
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    const box=stage.getBoundingClientRect(),unit=Math.min(box.width/1090,box.height/715);
    if(pointers.size>=2&&gesture.d){
      const c=twoTouches();
      const dx=(gesture.x-box.left-box.width/2)/unit,dy=(gesture.y-box.top-box.height/2)/unit;
      scale=bounds(gesture.scale*c.d/gesture.d,1,4);
      offsetX=dx-(dx-gesture.sx)*scale/gesture.scale+(c.x-gesture.x)/unit;
      offsetY=dy-(dy-gesture.sy)*scale/gesture.scale+(c.y-gesture.y)/unit;
      paintView();
    }else if(scale>1.005&&pointers.size===1){
      const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
      if(Math.hypot(dx,dy)>5||gesture.moved){
        gesture.moved=true;stage.setPointerCapture(e.pointerId);
        stage.classList.add('dragging');clearHover();offsetX=gesture.sx+dx/unit;offsetY=gesture.sy+dy/unit;paintView();
      }
    }
    return;
  }
  if(e.pointerType==='mouse'&&!e.buttons)tooltip(codeFor(e.target),e.clientX,e.clientY)
});
function endGesture(e){
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(gesture?.moved)ignoreClickUntil=performance.now()+180;
  if(!pointers.size){gesture=null;stage.classList.remove('dragging')}
  else if(pointers.size===1){
    const [x,y]=[...pointers.values()][0];gesture={x,y,sx:offsetX,sy:offsetY,moved:true};
  }
}
for(const t of ['pointerup','pointercancel'])window.addEventListener(t,endGesture);
stage.addEventListener('pointerleave',clearHover);
map.addEventListener('click',e=>{
  if(performance.now()<ignoreClickUntil)return;
  const code=codeFor(e.target);clearHover();
  if(code)openEditor(code,$('#area-'+code),false);else closeEditor(false);
});
map.addEventListener('focusin',e=>{
  if(!e.target.matches('.region:focus-visible'))return;
  const code=codeFor(e.target);
  if(!code)return;
  const box=$('#badge-'+code).getBoundingClientRect();
  const parent=stage.getBoundingClientRect();
  if(box.x<parent.x||box.right>parent.right||box.y<parent.y||box.bottom>parent.bottom)zoomTo(1);
  const p=$('#badge-'+code).getBoundingClientRect();
  tooltip(code,p.left+p.width/2,p.top+9)
});
map.addEventListener('focusout',clearHover);
map.addEventListener('keydown',e=>{
  const code=codeFor(e.target);
  if(code&&['Enter',' '].includes(e.key)){e.preventDefault();clearHover();openEditor(code,e.target,true)}
});
function renderList(){
  const q=normalize($('#query').value);
  const items=CANTONS.filter(c=>{
    if(filter!==null&&records[c.code]!==filter)return false;
    return matchPlace(c,q);
  }).sort(sortPlaces);
  const chip=$('#list-filter');chip.hidden=filter===null;
  if(filter!==null){
    chip.innerHTML='<button aria-label="'+T.clear+'">'+LEVELS[filter].name+icon('X')+'</button><span>'+countText(items.length)+'</span>';
    chip.querySelector('button').onclick=()=>{filter=null;renderList();renderLegend()}
  }
  $('#canton-list').innerHTML=items.map(c=>{
    const l=LEVELS[records[c.code]];
    return '<button class="list-item" data-code="'+c.code+'" aria-pressed="'+(active===c.code)+'"><img src="'+crest(c.code)+'" alt="">'+names(c)+'<span class="tag" style="background:'+l.color+(l.value?'20':'95')+';color:'+l.ink+'">'+l.name+'</span></button>';
  }).join('')||'<div class="empty"><p>'+T.empty+'</p><button class="text-button" id="clear-list">'+T.all+'</button></div>';
  if(!items.length)$('#clear-list').onclick=()=>switchMode('list');
}
function switchMode(next,level=null){
  closeEditor(false);clearHover();mode=next;filter=level;
  const list=mode==='list';
  $('#atlas').classList.toggle('listing',list);
  $('#mode-map').setAttribute('aria-pressed',!list);$('#mode-list').setAttribute('aria-pressed',list);
  $('#map-view').hidden=list;$('#list-view').hidden=!list;$('.list-search').hidden=!list;
  $('#query').value='';$('#canton-list').scrollTop=0;
  queryExample();
  if(list)renderList();else paintView();
  renderLegend();
}
$('#mode-map').onclick=()=>switchMode('map');
$('#mode-list').onclick=()=>switchMode('list');
$('#query').oninput=()=>{closeEditor(false);renderList();$('#canton-list').scrollTop=0};
$('#canton-list').onclick=e=>{
  const row=e.target.closest('button.list-item');if(row)openEditor(row.dataset.code,row,e.detail===0)
};
function renderLegend(){
  const {counts}=total();
  $('#legend').innerHTML=DESC.map(l=>{
    const count=counts[l.value];
    const hint=T.filter+' · '+l.name+' · '+pointText(l.value)+' · '+countText(count);
    return '<button class="level-line" data-level="'+l.value+'" title="'+hint+'" aria-pressed="'+(filter===l.value)+'" aria-label="'+hint+'">'+symbol(l)+'<span class="level-name"><strong>'+l.name+'</strong><span class="point">'+pointText(l.value)+'</span></span><span class="howmany"><b>'+count+'</b></span></button>';
  }).join('');
}
$('#legend').onclick=e=>{
  const row=e.target.closest('[data-level]');if(!row)return;
  const value=Number(row.dataset.level);
  switchMode('list',filter===value?null:value);
  if(small.matches)$('#atlas').scrollIntoView({block:'nearest',behavior:'smooth'});
};
const sheet=$('#sheet'),editor=$('#editor');
function closeEditor(restore=true){
  if(!active)return;
  const prev=active;active=null;clearHover();
  if(sheet.open)sheet.close();
  editor.hidden=true;$('#side').append(editor);
  $('#breakdown').hidden=false;
  const current=$('.list-item[data-code="'+prev+'"]');if(current)current.setAttribute('aria-pressed','false');
  if(restore&&editorTrigger?.isConnected)editorTrigger.focus({preventScroll:true});
  editorTrigger=null;
}
function openEditor(code,trigger,keyboard){
  if(!BY_CODE[code])return;
  if(active===code&&!small.matches){closeEditor(false);return}
  const c=BY_CODE[code];
  $('#toast').hidden=true;
  active=code;editorTrigger=trigger;emphasize();
  for(const row of $$('.list-item'))row.setAttribute('aria-pressed',code===row.dataset.code);
  editor.innerHTML='<div class="edit-head"><img src="'+crest(code)+'" alt=""><div class="names" id="edit-title">'+names(c)+'</div>'+closeButton()+'</div><div id="options" role="group" aria-labelledby="edit-title">'+
     DESC.map(l=>'<button data-option="'+l.value+'" class="level-line" aria-pressed="'+(records[code]===l.value)+'">'+symbol(l)+'<span class="option-desc"><strong>'+l.name+'</strong><span class="point">'+pointText(l.value)+'</span><small>'+l.note+'</small></span><span class="checkmark">'+(records[code]===l.value?icon('Check'):'')+'</span></button>').join('')+'</div>';
  editor.hidden=false;
  if(small.matches){sheet.append(editor);sheet.showModal()}
  else{$('#breakdown').hidden=true;if(keyboard)$('#options button').focus({preventScroll:true})}
  $('.edit-head .close').onclick=()=>closeEditor();
  $('#options').onclick=e=>{
    const b=e.target.closest('[data-option]');if(!b)return;
    const val=Number(b.dataset.option),update=records[code]!==val;
    const shouldFocus=e.detail===0;
    closeEditor(false);
    if(update)setRecords({...records,[code]:val},titleOf(c)+' · '+LEVELS[val].name);
    if(shouldFocus){
      const dest=mode==='map'?$('#area-'+code):$('.list-item[data-code="'+code+'"]')||$('#mode-list');
      dest.focus({preventScroll:true});
    }
  };
}
sheet.addEventListener('cancel',e=>{e.preventDefault();closeEditor()});
small.addEventListener('change',()=>{closeEditor(false);paintView()});
document.addEventListener('keydown',e=>{
  if($('#modal').open||sheet.open)return;
  if(e.key==='Escape'){if(active)closeEditor();else clearHover()}
  if(e.key.toLowerCase()==='z'&&(e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.target.matches('input,textarea')){
    e.preventDefault();undo();
  }
});
const coverage=$('#progress');
const marks=CANTONS.map(()=>{
  const tick=document.createElement('span');
  tick.setAttribute('aria-hidden','true');
  coverage.append(tick);
  return tick;
});
function render(){
  const {points,visited,pct}=total();
  $('#score').textContent=points;$('#reached').textContent=visited;
  $('#percentage').textContent=pct+'%';
  coverage.setAttribute('aria-valuenow',String(visited));
  marks.forEach((mark,i)=>mark.classList.toggle('filled',i<visited));
  const missing=26-visited;
  const label=visited===0?T.home:missing===0?T.complete:missing===1?T.missingOne:T.missing.replace('{n}',missing);
  $('#journey').innerHTML=icon(visited===0?'House':missing?'Flag':'Trophy')+'<span>'+label+'</span>'+icon('ChevronRight');
  $('#journey').classList.toggle('start',!visited);
  $('#journey').title=visited===0?T.home:missing===0?T.shareImage:T.quickOpen;
  $('#reset').disabled=visited===0;$('#undo').disabled=historyStack.length===0;
  for(const c of CANTONS){
    const l=LEVELS[records[c.code]],area=$('#area-'+c.code);
    area.setAttribute('fill',l.color);
    area.setAttribute('aria-label',titleOf(c)+' · '+c.code+' · '+l.name+' · '+pointText(l.value));
    $('#badge-'+c.code).classList.toggle('dark',[1,2,TOP].includes(l.value)&&!c.leader);
  }
  renderLegend();
  if(mode==='list')renderList();
}
$('#undo').onclick=undo;
$('#journey').onclick=()=>{
  const {visited}=total();
  if(visited===26){$('#share').click();return}
  if(visited){switchMode('list',0);return}
  displayModal(T.homeTitle,'<p>'+T.homeInfo+'</p><div class="list-search home-search">'+icon('Search')+'<input type="search" id="home-search" autocomplete="off" placeholder="'+T.query+'" aria-label="'+T.query+'"></div><div id="home-list"></div>','residence');
  const picker=$('#home-list'),q=$('#home-search');
  const draw=()=>{
    const query=normalize(q.value);
    picker.innerHTML=CANTONS.filter(c=>matchPlace(c,query)).sort(sortPlaces).map(c=>'<button class="list-item" data-code="'+c.code+'"><img src="'+crest(c.code)+'" alt="">'+names(c)+icon('ChevronRight')+'</button>').join('')||'<p class="empty">'+T.empty+'</p>';
    picker.scrollTop=0;
  };
  draw();q.oninput=draw;
  picker.onclick=e=>{
    const btn=e.target.closest('button[data-code]');if(!btn)return;
    const code=btn.dataset.code;
    modal.close();setRecords({...records,[code]:TOP},titleOf(BY_CODE[code])+' · '+LEVELS[TOP].name);
  };
};
initMap();render();paintView();new ResizeObserver(paintView).observe(stage);
const modal=$('#modal');
for(const dialog of [sheet,modal]){
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){
      if(dialog===sheet)closeEditor();else dialog.close()
    }
  });
}
function displayModal(title,body,cls=''){
  closeEditor(false);clearHover();$('#toast').hidden=true;
  modal.className=cls;
  $('#modal-body').innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+title+'</h2>'+closeButton()+'</div>'+body;
  $('#modal .close').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function help(){
  displayModal(T.how,
    '<p>'+T.helpIntro+'</p><div class="help-list">'+DESC.map(l=>
      '<div class="help-item">'+symbol(l)+'<div><strong>'+l.name+'</strong><span class="point">'+pointText(l.value)+'</span><small>'+l.note+'</small></div></div>'
    ).join('')+'</div><p>'+T.example+'</p><p>'+T.rules+'</p><p>'+T.searchHelp+'</p>'+
    '<div class="dialog-info">'+icon('Info')+T.hint+'</div><button class="primary block" id="got-it">'+T.close+'</button>');
  $('#got-it').onclick=()=>modal.close();
}
$('#rules').onclick=$('#help').onclick=help;
function confirmAction(title,body,label,run,isDanger=false,back){
  displayModal(title,'<p>'+body+'</p><div class="button-row"><button class="secondary" id="cancel">'+T.cancel+'</button><button class="'+(isDanger?'danger':'primary')+'" id="accept">'+label+'</button></div>');
  $('#cancel').onclick=back||(()=>modal.close());
  $('#accept').onclick=()=>{modal.close();run()};
}
$('#reset').onclick=()=>confirmAction(T.resetTitle,T.resetBody,T.reset,()=>{switchMode('map');zoomTo(1);setRecords(blank(),T.resetDone)},true);
$('#source').onclick=()=>{
  const ref=(path,name)=>'<a href="'+path+'" target="_blank" rel="noopener">'+name+'</a>';
  displayModal(T.credits,
    '<h3>'+T.source+'</h3><p>©swisstopo · '+ref('https://www.swisstopo.admin.ch/en/landscape-model-swissboundaries3d','swissBOUNDARIES3D')+' · '+ref('https://www.swisstopo.admin.ch/en/landscape-model-swisstlmregio','swissTLMRegio')+'<br>'+T.mapData+'</p>'+
    '<h3>'+T.flags+'</h3><p>'+ref('https://github.com/ylerjen/swiss-flags','Swiss Flags')+' © 2019 Yann Lerjen ('+ref('flags/license.txt','MIT')+')</p>'+
    '<h3>'+T.fonts+'</h3><p>'+ref('icons-license.txt','Lucide')+' · '+ref('fonts/inter_license.txt','Inter')+'</p>'+
    '<h3>'+T.how+'</h3><p>'+T.inspiration+' '+ref('https://uub.jp/kkn/','Keikenchi')+'</p>');
};
async function copyText(text,button){
  const previous=button.innerHTML;
  try{
    if(mobileHost.native)mobileHost.send('copy',text);
    else await navigator.clipboard.writeText(text);
    button.innerHTML=icon('Check')+T.copied;
    setTimeout(()=>button.innerHTML=previous,2200);
  }catch{
    const input=document.createElement('textarea');
    input.value=text;input.rows=3;input.style.width='100%';input.readOnly=true;
    input.setAttribute('aria-label',T.copyText);
    button.parentNode.after(input);input.focus();input.select();
    let copied=false;
    try{copied=document.execCommand('copy')}catch{}
    if(copied)input.remove();
    button.innerHTML=copied?icon('Check')+T.copied:T.manual;
    setTimeout(()=>button.innerHTML=previous,2600);
  }
}
// CH3 (2.4 and later): the seven levels 0 to 6. CH1 (up to 2.3) used the same layout with six levels.
// Codes are in the same alphabetical order on all devices.
const orderedIDs=CANTONS.map(c=>c.code).sort();
function checksum(data){
  return String([...data].reduce((s,d)=>(s*7+Number(d))%97,0)).padStart(2,'0')
}
function encode(r){
  const body=orderedIDs.map(id=>r[id]).join('');
  return 'CH3-'+body+'-'+checksum(body);
}
// CH2 was used in 2.0 and 2.1. Verify its full digest and extract only the canton levels.
// CH1 and CH2 hold the six levels of 2.3 and earlier, which are moved to the current scale.
function compactCode(raw){
  if(typeof raw!=='string'||raw.length>20000)return '';
  return raw.normalize('NFKC').toUpperCase().replace(/[\s‐‑–—-]/g,'');
}
function decode(raw){
  const compact=compactCode(raw);
  const body=compact.slice(3,29);
  if(/^CH3[0-6]{26}[0-9]{2}$/.test(compact)){
    if(checksum(body)!==compact.slice(-2))return null;
    return Object.fromEntries(orderedIDs.map((id,i)=>[id,Number(body[i])]));
  }
  if(/^CH1[0-5]{26}[0-9]{2}$/.test(compact)){
    if(checksum(body)!==compact.slice(-2))return null;
  }else if(/^CH2[0-5]{26}(?:[0-9]{7}[1-3]){1,1768}[0-9A-F]{8}$/.test(compact)){
    let hash=2166136261;
    for(const d of compact.slice(3,-8))hash=Math.imul(hash^d.charCodeAt(0),16777619)>>>0;
    if(hash.toString(16).toUpperCase().padStart(8,'0')!==compact.slice(-8))return null;
  }else return null;
  return Object.fromEntries(orderedIDs.map((id,i)=>[id,FROM_SIX[Number(body[i])]]));
}
function manageData(){
  const code=encode(records);
  displayModal(T.transfer,
    '<p>'+T.dataInfo+'</p>'+
    '<div class="transfer-label"><label for="transfer">'+T.current+'</label><button id="copy-code" class="text-button">'+icon('Copy')+T.copyCode+'</button></div><input type="text" readonly id="transfer" value="'+code+'">'+
    '<h3><label for="restore-code">'+T.restoreTitle+'</label></h3><input type="text" id="restore-code" autocomplete="off" spellcheck="false" placeholder="'+T.paste+'"><p role="alert" id="data-error"></p>'+
    '<button class="primary block" id="restore">'+T.restore+'</button>');
  $('#transfer').onclick=e=>e.target.select();
  $('#copy-code').onclick=e=>copyText(code,e.currentTarget);
  $('#restore').onclick=()=>{
    const raw=$('#restore-code').value,next=decode(raw);
    if(!next){$('#data-error').textContent=T.invalid;return}
    const {points,visited}=total(next);
    const prefix=compactCode(raw).slice(0,3);
    const legacy=(prefix==='CH3'?'':'<br>'+T.oldCode)+(prefix==='CH2'?'<br>'+T.legacyCode:'');
    confirmAction(T.confirm,T.replace+'<br><b>'+countText(visited)+' · '+pointText(points)+'</b>'+legacy,T.restore,()=>{
      switchMode('map');zoomTo(1);setRecords(next,T.restored);
    },false,manageData);
  };
}
$('#data').onclick=manageData;
