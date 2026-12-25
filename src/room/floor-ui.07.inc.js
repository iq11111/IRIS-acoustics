    '<p>Оценка для отдельных однородных пластин. Нагрузка от прямого звука у жёсткой границы и от опор. Излучение к слушателю без повторных отражений. Передача через стыки, соседние комнаты и раскачка здания не рассчитаны.</p>';
  return txt+sol.warnings.map(x=>'<p class="f14warning">'+x+'</p>').join('')+'</div>';
 }
 return {html,bind,summary};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=FloorUI14;

;
/* IRIS · profile in mm. z=0 is the front plane of the gasket, +z inward.
 * Hornresp Driver Front Volume (D1..D3, H1..H3) defines the measurements.
 * The volume here is our own solid-of-revolution integral, not a fit to
 * Hornresp. No term in this module changes enclosure displacement.
 */
