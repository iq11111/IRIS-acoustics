</script><script>(()=>{
'use strict';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Theme and camera are view preferences, never part of a project or undo step.
function isDark12(){return document.documentElement.dataset.theme==='dark'}
function initTheme12(){
 const theme=$('theme12'),root=document.documentElement;
 const sync=()=>{
   const state=isDark12();
   theme.setAttribute('aria-pressed',String(state));
   theme.title=state?'Переключить на светлую тему':'Переключить на тёмную тему';
 };
 sync();
 theme.onclick=()=>{
   root.dataset.theme=isDark12()?'light':'dark';
   try{localStorage.setItem('iris.ui.theme',root.dataset.theme)}catch{}
   sync();display();draw();
 };
 document.addEventListener('keydown',e=>{
   if(e.key!=='Home'||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||
      e.target.isContentEditable||e.target.closest?.('input,textarea,select,dialog,[role=slider]')||
      document.querySelector('dialog[open]')||!['model','walls'].includes(sheet))return;
   e.preventDefault();(sheet==='walls'?wallView:activeScene()).reset()
 });
}
const paths={
room:"M3 19V5l9-3 9 3v14l-9 3zM12 2v12l9 5M3 19l9-5",
help:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14M12 17v.1",
undo:"M9 4 3 10l6 6M3 10h11q7 0 7 6t-7 6",open:"M3 18V5h6l3 3h8v3M2 19h17l3-8H6z",save:"M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8",pencil:"M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4",
cube:"M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10",swap:"M3 7h17l-4-4M21 17H4l4 4",layers:"M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
front:"M3 3h18v18H3zM17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",reset:"M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",
move:"M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M9 19l3 3 3-3M19 9l3 3-3 3",copy:"M3 3h13v13H3zM9 19v2h12V9h-2",download:"M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",close:"M5 5l14 14M5 19 19 5",check:"M4 12l5 5L20 6",warning:"M12 3 2 21h20zM12 9v5m0 3v.2"};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
all('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
let song13=null;
