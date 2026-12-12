/* BLUE DIARY sync adapter contract.
   No school endpoint, credentials, cookies or tokens are embedded here.
   A provider can be registered only after its official access method is verified. */
(function(){
  'use strict';
  const state={status:'disconnected',provider:null,lastSync:null,error:null};
  const listeners=new Set();
  function snapshot(){return Object.freeze({...state,provider:state.provider?state.provider.name:null});}
  function emit(){const value=snapshot();listeners.forEach(fn=>{try{fn(value)}catch(e){console.error('Sync listener:',e)}});}
  function subscribe(fn){if(typeof fn!=='function')throw new TypeError('Listener must be a function');listeners.add(fn);fn(snapshot());return()=>listeners.delete(fn);}
  function registerProvider(provider){
    if(!provider||typeof provider!=='object'||typeof provider.name!=='string'||!provider.name.trim())throw new TypeError('Provider must have a name');
    for(const key of ['getGrades','getHomework','getSchedule'])if(typeof provider[key]!=='function')throw new TypeError('Provider is missing '+key);
    if(provider.official!==true)throw new Error('Only verified official providers can be registered');
    state.provider=provider;state.status='ready';state.error=null;emit();
  }
  function unregisterProvider(){state.provider=null;state.status='disconnected';state.error=null;emit();}
  async function refresh(){
    if(!state.provider){state.status='disconnected';state.error=null;emit();return {ok:false,reason:'no_provider'};}
    state.status='syncing';state.error=null;emit();
    try{
      const [grades,homework,schedule]=await Promise.all([state.provider.getGrades(),state.provider.getHomework(),state.provider.getSchedule()]);
      const data={grades,homework,schedule};
      state.lastSync=new Date().toISOString();state.status='ready';emit();
      return {ok:true,data,lastSync:state.lastSync};
    }catch(error){
      state.status='error';state.error=String(error&&error.message||'Sync failed');emit();
      return {ok:false,reason:'provider_error',error:state.error};
    }
  }
  window.BlueDiarySync=Object.freeze({subscribe,registerProvider,unregisterProvider,refresh,getStatus:snapshot});
  document.addEventListener('DOMContentLoaded',()=>{
    const badge=document.getElementById('syncStatus'),description=document.getElementById('syncDescription');
    if(!badge||!description)return;
    subscribe(s=>{
      badge.textContent=s.status==='syncing'?'Проверка…':s.status==='ready'?'Источник подготовлен':s.status==='error'?'Ошибка источника':'Источник не подключён';
      description.textContent=s.status==='ready'?'Официальный источник зарегистрирован. Данные можно запрашивать через модуль синхронизации.':s.status==='error'?'Источник временно недоступен. Локальные данные дневника не затронуты.':'Модуль синхронизации подготовлен. Ожидается безопасный официальный источник данных.';
    });
  });
})();