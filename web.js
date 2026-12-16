'use strict';
// Browser build only (dist/web). The Android and iOS apps never load this file.
// Records stay in this browser's localStorage, exactly as in the shared code. Nothing is sent anywhere.
(()=>{
  const root=document.documentElement;
  const framed=(()=>{try{return window.self!==window.top}catch{return true}})();
  root.classList.add('web');
  if(framed)root.classList.add('framed');

  if(!framed){
    // On the app's own website: work offline and ask the browser not to evict the records.
    if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
      window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{})});
    }
    if(navigator.storage&&navigator.storage.persist){
      navigator.storage.persisted().then(done=>done||navigator.storage.persist()).catch(()=>{});
    }
    return;
  }

  // Inside a framed preview (for example a Claude artifact link), the browser refuses
  // <a download> and Web Share. Hide those buttons and offer what works there instead.
  const HINT={
    de:'Halte das Bild gedrückt, um es zu sichern.',
    fr:'Appuie longuement sur l’image pour l’enregistrer.',
    it:'Tieni premuto sull’immagine per salvarla.',
    en:'Press and hold the image to save it.'
  };
  let downloads=null;
  if(window.claude&&typeof window.claude.use==='function'){
    window.claude.use('downloads').then(d=>{
      downloads=d||null;
      root.classList.toggle('can-download',!!downloads);
      const hint=document.getElementById('web-hint');
      if(hint)hint.hidden=!!downloads;
    }).catch(()=>{});
  }
  // Capture phase: runs before the page's own handler, whose download the frame would refuse.
  document.addEventListener('click',e=>{
    const button=e.target.closest&&e.target.closest('#download');
    if(!button)return;
    e.preventDefault();e.stopPropagation();
    if(!downloads)return;
    const snapshot={...records};
    postcard(snapshot)
      .then(blob=>downloads.save({filename:'CH26-'+total(snapshot).points+'.png',data:blob}))
      .then(()=>{
        const note=document.getElementById('share-alert');
        if(note){note.hidden=false;note.style.color='#12664b';note.textContent=T.imageSaved}
      })
      .catch(()=>{});
  },true);
  new MutationObserver(()=>{
    const preview=document.getElementById('share-preview');
    if(!preview||document.getElementById('web-hint'))return;
    const hint=document.createElement('p');
    hint.id='web-hint';hint.className='web-hint';
    hint.textContent=HINT[language]||HINT.en;
    hint.hidden=!!downloads;
    preview.after(hint);
  }).observe(document.getElementById('modal-body'),{childList:true});
})();
