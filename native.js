'use strict';
// Only bundled content can use these platform features. No remote URL is loaded in this view.
const mobileHost=(()=>{
  const os=window.__hostOS;
  const native=os==='ios'||os==='android';
  let port;
  const waiting=[];
  function send(action,value=''){
    if(!native)throw new Error('Native action unavailable');
    const body=JSON.stringify({action,value});
    if(os==='ios'){window.webkit.messageHandlers.canton.postMessage(body);return}
    if(port)port.postMessage(body);
    else if(waiting.length<10)waiting.push(body);
    else throw new Error('Port unavailable');
  }
  if(os==='android')window.addEventListener('message',e=>{
    if(port||e.data!=='canton-ready'||e.ports.length!==1)return;
    port=e.ports[0];
    while(waiting.length)port.postMessage(waiting.shift());
  });
  // The apps keep one line of 26 digits in alphabetical canton order: levels 0 to 6 since 2.4.
  // __legacyTrip is the line saved by 2.3 and earlier (0 to 5), read once to move it to the new scale.
  const digits=(data,top)=>{
    if(!data)return null;
    if(!new RegExp('^[0-'+top+']{26}$').test(data))throw new Error('Invalid saved trip');
    return JSON.stringify(Object.fromEntries(CANTONS.map(c=>c.code).sort().map((code,i)=>[code,Number(data[i])])));
  };
  const read=key=>native?digits(window.__initialTrip,6):localStorage.getItem(key);
  const readLegacy=key=>native?digits(window.__legacyTrip,5):localStorage.getItem(key);
  const write=(key,r)=>{
    if(!native){localStorage.setItem(key,JSON.stringify(r));return}
    const body=Object.keys(r).sort().map(key=>r[key]).join('');
    if(!/^[0-6]{26}$/.test(body))throw new Error('Invalid trip');
    send('save',body);window.__initialTrip=body;
  };
  function sendImage(action,blob){
    const reader=new FileReader();
    reader.addEventListener('load',()=>{try{send(action,reader.result.split(',')[1])}catch{report('image-error')}});
    reader.addEventListener('error',()=>report('image-error'));reader.readAsDataURL(blob);
  }
  function report(message){
    if(message==='save-error'){noticeSave();return}
    const el=document.getElementById('share-alert');
    if(!el||!document.getElementById('modal').open)return;
    el.hidden=false;
    el.textContent=message==='saved'?T.imageSaved:T.imageError;
    el.style.color=message==='saved'?'#12664b':'';
  }
  function back(){
    if(modal.open){modal.close();return true}
    if(active){closeEditor(false);return true}
    if(mode==='list'&&$('#query').value){$('#query').value='';renderList();return true}
    if(mode==='list'){switchMode('map');return true}
    if(scale>1.01){zoomTo(1);return true}
    return false;
  }
  function quick(action){
    if(modal.open)modal.close();
    closeEditor(false);
    if(action==='search'){switchMode('list');$('#query').focus()}
    if(action==='unvisited')switchMode('list',0);
    if(action==='share')$('#share').click();
  }
  return {native,os,send,read,readLegacy,write,sendImage,report,quick,back};
})();
window.cantonMobile=mobileHost;
