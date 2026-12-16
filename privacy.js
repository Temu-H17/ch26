'use strict';
// If distributing the app, set a public support contact and rebuild it.
const privacyContact='';
document.querySelector('#privacy').onclick=()=>{
  displayModal(T.privacy,
    ['stored','shared','delete'].map(k=>'<h3>'+T[k+'Heading']+'</h3><p>'+T[k+'Body']+'</p>').join('')+
    (privacyContact?'<h3>'+T.contact+'</h3><p id="contact-line"></p>':''));
  if(privacyContact)document.getElementById('contact-line').textContent=privacyContact;
};
document.addEventListener('click',e=>{
  const link=e.target.closest('a');if(!link)return;
  const text=LICENSE_TEXT[link.getAttribute('href')];if(typeof text!=='string')return;
  e.preventDefault();
  displayModal(link.textContent,'<pre class="license-text"></pre><button class="secondary block" id="back-to-sources">'+T.credits+'</button>');
  document.querySelector('.license-text').textContent=text;
  document.querySelector('#back-to-sources').onclick=()=>document.getElementById('source').click();
});
