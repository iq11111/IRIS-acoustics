// SPDX-License-Identifier: AGPL-3.0-only
// Only the public Compact host has a resume slot. Never share or replace the
// desktop editor's journal. The module registry still validates every load.
const compactHost=(()=>{
 const web=/^https?:$/.test(location.protocol),slot='iris.compact.v1',key='iris.ui.language';
 function recall(){try{return localStorage.getItem(slot)}catch{return null}}
 function persist(text){
  try{localStorage.setItem(slot,text);return true}catch{return false}
 }
 let english=false;
 try{english=localStorage.getItem(key)==='en'}catch{}
 if(location.hash==='#en'||location.hash==='#ru')english=location.hash==='#en';
 document.documentElement.lang=english?'en':'ru';
 return Object.freeze({
  compact:'Compact · @IRIS_RELEASE@',english,persist,recall,
  source:'https://github.com/iq11111/IRIS-acoustics/tree/preview/@IRIS_BRANCH@',
  language(value){
   document.documentElement.lang=value?'en':'ru';
   try{localStorage.setItem(key,document.documentElement.lang)}catch{}
   if(web&&['#ru','#en'].includes(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  },
  leave(){location.assign((web?'./':'https://iq11111.github.io/IRIS-acoustics/')+'#'+document.documentElement.lang)}
 })
})();
