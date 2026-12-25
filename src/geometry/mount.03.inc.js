  text(182,492+extra,'Монтажная схема',13,gray,600,'start');
  text(496,492+extra,f(w)+' × '+f(h)+' × '+f(d)+' мм     /     t '+f(t)+' мм',14,ink,700);
  text(939,492+extra,'Размеры в мм   ·   Корзина условно',12,gray,400,'end');
  return page.join('')+'</svg>';
}
