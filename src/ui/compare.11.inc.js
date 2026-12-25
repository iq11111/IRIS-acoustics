 $('checkLoad').onclick=()=>upload.click();
 upload.onchange=async()=>{
  const f=upload.files[0];if(!f)return;
  upload.value='';const id=++token;
  try{
   if(f.size>5000000)throw new Error('Размер файла должен быть до 5 МБ.');
   const bytes=await f.arrayBuffer();if(id!==token)return;
   let t=new TextDecoder().decode(bytes);if(t.includes('�'))t=new TextDecoder('windows-1251').decode(bytes);
   const d=parseDriver(t,f.name);
   menu.selectedIndex=-1;
