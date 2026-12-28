// SPDX-License-Identifier: AGPL-3.0-only
const VentedModule3=((kit,solver)=>{
  'use strict';
  function builtIn(){
    const kind='rectangular-vented';
    return kit.model(solver,{id:'box.vented',kind,labels:['Фазоинвертор','Vented box'],
      outputs:['iris.vented.response/1'],features:['piston','straight-round','complex-radiation','fb'],
      summary:['fb_Hz','Fb'],limit:['duct','quarter_Hz'],
      messages:{
        PORT_TOUCHES_WALL:['Труба вплотную к стенке. Канал закрыт.','The vent touches the wall. The duct is closed.'],
        PORT_PLUGGED:['Заглушка установлена. Вычтен объём трубы.','Plug fitted. Duct displacement retained.'],
        CHECK_APERTURE_OVERLAP:['Перекрываются равновеликие диски. Сверьте корзину и реальное отверстие.','Equivalent discs overlap. Check the actual basket and cutout.'],
        PARALLEL_SLIT_ESTIMATE:['Зазор у стенки оценён как параллельная щель.','Wall clearance is a parallel-slit estimate.'],
        CHECK_THIN_LAYER_AT_FB:['Проверьте условие тонкого слоя.','Check the thin boundary layer condition.'],
        CHECK_LUMPED_DUCT:['Четверть волны в трубе','Quarter wave in duct'],
        INTERSECTS_WALL:['Труба пересекает стенку','The duct crosses the opposite wall'],
        TOO_SHORT:['Длина меньше толщины панели','Length is less than the panel thickness']
      },
      axes:[
        {key:'portVelocityPeak_m_s',scale:1,labels:['Скорость','Air speed','m/s peak']},
        {key:'portFlow_m3_s',scale:1000,labels:['Поток','Port flow','L/s RMS']}
      ],
      csv:[
        ['conePressure_Pa','Pa'],['leakPressure_Pa','Pa'],['portPressure_Pa','Pa'],['portFlow_m3_s','m3_s'],
        ['conePressurePhase_rad'],['leakPressurePhase_rad'],['portPressurePhase_rad'],['portFlowPhase_rad'],
        ['portVelocityRms_m_s'],['portVelocityPeak_m_s'],['gapVelocityPeak_m_s']
      ],
      traces:[
        {key:'conePressurePhase_rad',axis:4,scale:180/Math.PI,color:'#385fc6',labels:['Диффузор','Cone']},
        {key:'portPressurePhase_rad',axis:4,scale:180/Math.PI,color:'#dd622e',labels:['Порт','Port']},
        {key:'gapVelocityPeak_m_s',axis:7,scale:1,color:'#dd622e',labels:['Просвет','Clearance']},
        {key:'conePressure_Pa',axis:1,color:'#385fc6',labels:['Диффузор','Cone']},
        {key:'portPressure_Pa',axis:1,color:'#dd622e',labels:['Порт','Port']},
        {key:'leakPressure_Pa',axis:1,color:'#9167c8',labels:['Утечка','Leak']}
      ],
      controls:[
        ['port.bore_m',1000,'Диаметр, мм','Bore, mm'],
        ['port.length_m',1000,'Длина, мм','Length, mm'],
        ['port.wall_m',1000,'Стенка трубы, мм','Tube wall, mm'],
        ['port.end_over_d',1,'Поправка L / D','End correction L / D'],
        ['port.x_m',1000,'Центр X, мм','Centre X, mm'],
        ['port.y_m',1000,'Центр Y, мм','Centre Y, mm'],
        ['port.wallFriction','bool','Трение в трубе','Wall friction'],
        ['port.closure',['open','plugged'],'Заглушка','Plug']
      ],
      initial:()=>({...kit.sample(solver.schema,kind,{gamma:1,qa:100,ql:7}),
        port:{kind:'straight-round',face:'front',x_m:.385,y_m:.18,bore_m:.08,wall_m:.003,
          length_m:.22,end_over_d:.732,dynamicViscosity_Pa_s:1.81e-5,wallFriction:false,closure:'open'}})});
  }
  return Object.freeze({builtIn});
})(typeof module!=='undefined'&&module.exports?require('./kit.cjs'):ModuleKit3,
   typeof module!=='undefined'&&module.exports?require('../core/vented.cjs'):VentedSI);
if(typeof module!=='undefined'&&module.exports)module.exports=VentedModule3;
