// SPDX-License-Identifier: AGPL-3.0-only
// Presentation only. Accept serialized data, never modules or translator callbacks.
function createLocales28(json){
 'use strict';
 const packs=new Map(), record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const valid=s=>typeof s==='string'&&s.trim()&&!/[<>&\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s);
 if(typeof json!=="string")throw TypeError("PACK_LIST");
 const list=JSON.parse(json);
 if(!Array.isArray(list))throw TypeError('PACK_LIST');
 for(const p of list){
   if(!record(p)||Object.keys(p).sort().join()!=='id,locale,messages,name,schema,version'||
      p.schema!=='iris.locale/1'||!Number.isSafeInteger(p.version)||p.version<1||
      typeof p.id!=='string'||!/^[a-z]{2,3}$/.test(p.id)||packs.has(p.id)||
      !valid(p.name)||!record(p.messages)||!valid(p.locale)||
      Intl.getCanonicalLocales(p.locale)[0]!==p.locale||p.locale.split('-')[0]!==p.id||
      !Intl.NumberFormat.supportedLocalesOf(p.locale).length)throw TypeError('PACK_INVALID');
   for(const [k,v] of Object.entries(p.messages)){
     if(!/^[a-z][a-z0-9]*(\.[a-z][A-Za-z0-9]*)+$/.test(k)||!valid(v))throw TypeError('MESSAGE_INVALID')
   }
   Object.freeze(p.messages);packs.set(p.id,Object.freeze(p))
 }
 const en=packs.get('en')?.messages;
 if(!en||!packs.has('ru')||!Object.keys(en).length)throw TypeError('BASE_REQUIRED');
 const keys=Object.freeze(Object.keys(en));
 function pack(id){
   if(!packs.has(id))throw RangeError('UNKNOWN_LANGUAGE');
   return packs.get(id)
 }
 function report(id){
   const {messages}=pack(id);
   return {missing:keys.filter(k=>!Object.hasOwn(messages,k)),unknown:Object.keys(messages).filter(k=>!Object.hasOwn(en,k))}
 }
 function text(id,k){
   if(!Object.hasOwn(en,k))throw RangeError('UNKNOWN_KEY');
   return pack(id).messages[k]??en[k]
 }
 const formats=new Map();
 function number(id,value,digits=2,trim=false){
   if(!Number.isInteger(digits)||digits<0||digits>12||!Number.isFinite(value))throw RangeError('INVALID_NUMBER');
   const locale=pack(id).locale,key=locale+'/'+digits+'/'+!!trim;
   if(!formats.has(key))formats.set(key,new Intl.NumberFormat(locale,{useGrouping:false,
     minimumFractionDigits:trim?0:digits,maximumFractionDigits:digits}));
   return formats.get(key).format(value)
 }
 const languages=Object.freeze(list.map(({id,name,locale,version})=>Object.freeze({id,name,locale,version})));
 function resolve(stored,hash){
   const url=hash?.slice(1);
   return packs.has(url)?url:packs.has(stored)?stored:'ru'
 }
 return Object.freeze({schema:'iris.locale/1',languages,keys,report,resolve,text,number,locale:id=>pack(id).locale})
}
// Shared native control for the page and the open Compact shadow root.
function localePicker28(doc,id,code,select){
 const menu=doc.createElement('select');
 menu.id=id;menu.setAttribute('translate','no');
 menu.setAttribute('aria-label',Locales28.text(code,'language.name'));
 for(const {id,name,locale} of Locales28.languages){
   const o=doc.createElement('option');
   o.value=id;o.textContent=name;o.lang=locale;menu.append(o)
 }
 menu.value=code;
 menu.onchange=()=>select(menu.value);
 return menu
}
