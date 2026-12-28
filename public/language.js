
(function(){
  'use strict';
  const supported=['en','hi','gu','mr','bn','ta','pa','te','kn','ml','ar'];
  const select=document.getElementById('kk-language-select');
  if(!select)return;
  const storageKey='kk_preferred_language';
  const browser=(navigator.languages&&navigator.languages[0]||navigator.language||'en').toLowerCase().split('-')[0];
  let saved=null;try{saved=localStorage.getItem(storageKey)}catch(e){}
  const initial=saved||(supported.includes(browser)?browser:'en');
  function setLang(lang){
    if(!supported.includes(lang))lang='en';
    document.documentElement.lang=lang;
    document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    select.value=lang;
    try{localStorage.setItem(storageKey,lang)}catch(e){}
    const combo=document.querySelector('.goog-te-combo');
    if(combo){
      const googleValue=lang==='en'?'':lang;
      if(combo.value!==googleValue){combo.value=googleValue;combo.dispatchEvent(new Event('change'));}
    }
  }
  window.googleTranslateElementInit=function(){
    new google.translate.TranslateElement({
      pageLanguage:'en',
      includedLanguages:'hi,gu,mr,bn,ta,pa,te,kn,ml,ar',
      autoDisplay:false
    },'google_translate_element');
    let tries=0;
    const timer=setInterval(function(){
      if(document.querySelector('.goog-te-combo')){clearInterval(timer);setLang(initial);}
      if(++tries>60)clearInterval(timer);
    },250);
  };
  select.value=initial;
  document.documentElement.lang=initial;
  document.documentElement.dir=initial==='ar'?'rtl':'ltr';
  select.addEventListener('change',function(){setLang(this.value)});
  const script=document.createElement('script');
  script.src='https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  script.async=true;script.onerror=function(){console.warn('Translation service could not be loaded; showing English content.')};
  document.head.appendChild(script);
})();
