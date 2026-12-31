// SPDX-License-Identifier: AGPL-3.0-only
// Only the public Compact host has a resume slot. Never share or replace the
// desktop editor's journal. The module registry still validates every load.
const compactHost=(()=>{
 const web=/^https?:$/.test(location.protocol),slot='iris.compact.v1',key='iris.ui.language';
 function recall(){try{return localStorage.getItem(slot)}catch{return null}}
 function persist(text){
  try{localStorage.setItem(slot,text);return true}catch{return false}
 }
 let stored;
 try{stored=localStorage.getItem(key)}catch{}
 let code=Locales28.resolve(stored,location.hash);
 document.documentElement.lang=code;
 function select(value){
   Locales28.locale(value);
   code=document.documentElement.lang=value;
   try{localStorage.setItem(key,value)}catch{}
   if(web&&['#ru','#en'].includes(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
 }
 return Object.freeze({
  compact:'Compact · @IRIS_RELEASE@',get english(){return code!=='ru'},persist,recall,
  term:k=>Locales28.text(code,k),
  picker:fn=>localePicker28(document,'compactLocale28',code,value=>{select(value);fn(value!=='ru')}),
  source:'https://github.com/iq11111/IRIS-acoustics/tree/preview/@IRIS_BRANCH@',
  language(value){select(value?'en':'ru')},
  leave(){location.assign((web?'./':'https://iq11111.github.io/IRIS-acoustics/')+'#'+document.documentElement.lang)}
 })
})();
