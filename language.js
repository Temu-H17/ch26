'use strict';
const AUTO_LANGS=Object.keys(WORDS);
const ENDONYMS={de:'Deutsch',fr:'Français',it:'Italiano',en:'English'};
const PREF_KEY='ch26:language';
// The first of the device's languages that the app offers (Swiss German counts as German).
// A device with none of German, French, Italian or English starts in English.
function automaticLanguage(tags) {
  for(let raw of tags){
    const k=raw.toLowerCase().split(/[-_]/)[0];
    if(k==='gsw')return 'de';
    if(AUTO_LANGS.includes(k))return k;
  }
  return 'en';
}
function savedLanguage(){
  let raw;
  try{raw=mobileHost.native?window.__preferredLocale:localStorage.getItem(PREF_KEY)}catch{}
  return Object.keys(ENDONYMS).includes(raw)?raw:'auto';
}
const systemLanguage=automaticLanguage(window.__languageTags?.split(',')||navigator.languages||[navigator.language]);
let preference=savedLanguage(),language=preference==='auto'?systemLanguage:preference,T=WORDS[language];
let order=new Intl.Collator(language,{sensitivity:'base'});
const titleOf=c=>PLACES[c.code][language];
const centerOf=c=>PLACES[c.code].examples;
const pointText=n=>n+'\u00a0'+((language==='fr'||language==='en')&&n===1?'pt':T.unit);
const countText=n=>n+'\u00a0'+(n===1?T.countOne:T.countMany);
const sortPlaces=(a,b)=>order.compare(titleOf(a),titleOf(b));
function normalize(t){
  return t.normalize('NFKC').toLowerCase().replace(/œ/g,'oe').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.,\s\-＝=\/’\u0027\u2010-\u2015]/g,'')
}
// A full canton name or code takes precedence over a partial landmark match (Bern vs Bernina).
const byName=new Map(),searchTerms=new Map();
for(const c of CANTONS){
  const p=PLACES[c.code];
  const official=[c.code,...AUTO_LANGS.map(lang=>p[lang])];
  for(const s of official)byName.set(normalize(s),c.code);
  const terms=[...official,...c.local.split(' / '),c.terms,p.examples,p.aliases];
  searchTerms.set(c.code,terms.flatMap(s=>[normalize(s),normalize(s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue'))]));
}
const matchPlace=(c,q)=>{
  if(!q)return true;
  const exact=byName.get(q);
  return exact?c.code===exact:searchTerms.get(c.code).some(s=>s.includes(q));
};
function queryExample(){
  const q=document.querySelector('#query');
  q.placeholder=q.clientWidth>222?T.query:T.shortQuery;
}
function localize(){
  const root=document.documentElement;
  root.lang=language+'-CH';
  document.title='CH26 · '+T.shareTitle;
  document.querySelector('meta[name=description]').content='CH26 · '+T.question;
  document.querySelectorAll('[data-text]').forEach(el=>el.textContent=T[el.dataset.text]);
  document.querySelectorAll('[data-aria]').forEach(el=>{
    const hint=T[el.dataset.aria];
    el.setAttribute('aria-label',hint);
    if(el.tagName==='BUTTON')el.title=hint;
  });
  document.querySelector('#lang-tag').textContent=language.toUpperCase();
  document.querySelector('#language').setAttribute('aria-label',T.language+' · '+ENDONYMS[language]);
  queryExample();
}
function chooseLanguage(choice){
  if(choice!=='auto'&&!Object.keys(ENDONYMS).includes(choice))return;
  preference=choice;
  language=choice==='auto'?systemLanguage:choice;
  T=WORDS[language];
  order=new Intl.Collator(language,{sensitivity:'base'});
  localize();render();paintView();
  if(saveWarning)noticeSave();
  try{
    if(mobileHost.native){
      mobileHost.send('language',choice);
      window.__preferredLocale=choice;
    }else localStorage.setItem(PREF_KEY,choice);
  }catch{toast(T.temporary)}
}
function languageMenu(){
  const list={...ENDONYMS,auto:T.auto+' · '+ENDONYMS[systemLanguage]};
  displayModal(T.language,'<div class="language-list">'+Object.entries(list).map(([key,label])=>
    '<button class="language-choice" data-lang="'+key+'" aria-pressed="'+(key===preference)+'"><span class="lang-key">'+(key==='auto'?icon('Smartphone'):key.toUpperCase())+'</span><span lang="'+(key==='auto'?language:key)+'">'+label+'</span>'+(key===preference?icon('Check'):'')+'</button>'
  ).join('')+'</div>');
  $('.language-list').onclick=e=>{
    const opt=e.target.closest('button[data-lang]');
    if(!opt)return;
    modal.close();chooseLanguage(opt.dataset.lang);
  };
}
localize();
document.querySelector('#language').onclick=languageMenu;
window.addEventListener('resize',queryExample);
