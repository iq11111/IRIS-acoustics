self.onmessage=({data})=>{try{if(!data||!["search","report"].includes(data.type))throw Error("Неизвестный запрос к расчёту ЧВ.");self.postMessage({result:data.type==="search"?QW19.search(data.input):QW19.report(data.input,data.params)})}catch(e){self.postMessage({error:String(e.message||e)})}};
</script>
