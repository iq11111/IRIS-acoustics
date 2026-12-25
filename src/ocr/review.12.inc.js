 $('other24').onclick=()=>{leave();openCatalog22(onPick)};
 take.onclick=()=>{check();if(take.disabled)return;leave();if(onPick){dialog.close();onPick(last)}else loadDriver(last)};
