// SPDX-License-Identifier: AGPL-3.0-only
const AxialModule3=((api,room)=>{
  'use strict';
  function builtIn(){
    const controls=[
      ['width_m',1,'Ширина, м','Width, m'],['depth_m',1,'Длина, м','Depth, m'],
      ['height_m',1,'Высота, м','Height, m'],['speed_m_s',1,'Скорость, м/с','Speed, m/s']];
    const meta={id:'environment.axial',version:'1.0.0',api:api.api,role:'environment',requires:[],
      types:['room-modes'],inputs:['rectangular-room-si/1'],outputs:['first-axial-Hz/1'],
      features:['overlay-only','rigid-walls'],labels:['Осевые моды комнаты','Axial room modes'],controls,
      detail:['Три первые осевые моды жёсткой комнаты. Это отметки частот без прогноза уровня в точке.',
              'First axial mode along each rigid-room axis. Frequency markers only, without listener SPL prediction.']};
    function compute(data){
      const {width_m:w,depth_m:d,height_m:h,speed_m_s:c}=data;
      if(Object.keys(data).length!==4||![w,d,h,c].every(Number.isFinite)||
         w<1||w>50||d<1||d>50||h<1||h>20||c<300||c>380)throw new RangeError('environment.axial');
      return {first_Hz:[[1,0,0],[0,1,0],[0,0,1]].map(([x,y,z])=>room.frequency(w,d,h,c,x,y,z))};
    }
    return Object.freeze({meta,compute,initial:()=>({width_m:4,depth_m:5,height_m:2.7,speed_m_s:343})});
  }
  return Object.freeze({builtIn});
})(typeof module!=='undefined'&&module.exports?require('./registry.cjs'):ModuleAPI3,
   typeof module!=='undefined'&&module.exports?require('../room/frequency.cjs'):RoomFrequencySI);
if(typeof module!=='undefined'&&module.exports)module.exports=AxialModule3;
