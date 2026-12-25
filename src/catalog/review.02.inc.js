 const link=(url,label)=>/^https?:\/\//i.test(url||'')?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+label+' ↗</a>':'';
