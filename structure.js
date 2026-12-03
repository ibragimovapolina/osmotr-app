// ================= Локальная сборка формы =================
//
// При офлайне строит структуру формы локально. Замечания берёт из кэша,
// фильтрует по showInApp (только те, что показывать в приложении).

function parseIntSafe(v) {
  if (v === null || v === undefined) return 0;
  const m = String(v).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

function buildFormStructure(apartment) {
  const roomsNum  = parseIntSafe(apartment && apartment.roomsNum);
  const bathrooms = parseIntSafe(apartment && apartment.bathrooms);
  const laundry   = String(apartment && apartment.laundry || '').toLowerCase().trim();
  const wardrobe  = String(apartment && apartment.wardrobe || '').toLowerCase().trim();
  const winR1     = parseIntSafe(apartment && apartment.winR1);
  const winR2     = parseIntSafe(apartment && apartment.winR2);
  const winR3     = parseIntSafe(apartment && apartment.winR3);
  const winK      = parseIntSafe(apartment && apartment.winK);

  const isYes = (v) => v === 'да' || v === 'yes' || v === 'true' || v === '1' || v === '+' || v === 'есть';

  const divisions = [];

  divisions.push({
    key: 'koridor', title: 'Коридор',
    objects: [
      { key: 'vhodnaya_dver', label: 'Входная дверь', criterion: 'Входная дверь' },
      { key: 'steny',         label: 'Стены',         criterion: 'Стены' },
      { key: 'poly',          label: 'Полы',          criterion: 'Полы' },
      { key: 'potolki',       label: 'Потолки',       criterion: 'Потолки' },
      { key: 'elektro',       label: 'Электроснабжение', criterion: 'Электроснабжение' },
      { key: 'shit',          label: 'Квартирный щит', criterion: 'Щит' },
      { key: 'seti',          label: 'Сети связи',    criterion: 'Сети связи' },
      { key: 'ops',           label: 'ОПС',           criterion: 'ОПС' }
    ]
  });

  const zhk1Objects = [
    { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
    { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
    { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
    { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' },
    { key: 'okno1',   label: 'Окно №1',         criterion: 'Окно' }
  ];
  if (winR1 >= 2) zhk1Objects.push({ key: 'okno2', label: 'Окно №2', criterion: 'Окно' });
  zhk1Objects.push({ key: 'radiator1', label: 'Радиатор №1', criterion: 'Радиатор' });
  if (winR1 >= 2) zhk1Objects.push({ key: 'radiator2', label: 'Радиатор №2', criterion: 'Радиатор' });
  divisions.push({ key: 'zhk1', title: 'Жилая комната №1', objects: zhk1Objects });

  if (roomsNum >= 2) {
    const zhk2Objects = [
      { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
      { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
      { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
      { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' },
      { key: 'okno1',   label: 'Окно №1',         criterion: 'Окно' }
    ];
    if (winR2 >= 2) zhk2Objects.push({ key: 'okno2', label: 'Окно №2', criterion: 'Окно' });
    zhk2Objects.push({ key: 'radiator1', label: 'Радиатор №1', criterion: 'Радиатор' });
    if (winR2 >= 2) zhk2Objects.push({ key: 'radiator2', label: 'Радиатор №2', criterion: 'Радиатор' });
    divisions.push({ key: 'zhk2', title: 'Жилая комната №2', objects: zhk2Objects });
  }

  if (roomsNum >= 3) {
    const zhk3Objects = [
      { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
      { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
      { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
      { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' },
      { key: 'okno1',   label: 'Окно №1',         criterion: 'Окно' }
    ];
    if (winR3 >= 2) zhk3Objects.push({ key: 'okno2', label: 'Окно №2', criterion: 'Окно' });
    zhk3Objects.push({ key: 'radiator1', label: 'Радиатор №1', criterion: 'Радиатор' });
    if (winR3 >= 2) zhk3Objects.push({ key: 'radiator2', label: 'Радиатор №2', criterion: 'Радиатор' });
    divisions.push({ key: 'zhk3', title: 'Жилая комната №3', objects: zhk3Objects });
  }

  const kuhnyaObjects = [
    { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
    { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
    { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
    { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' },
    { key: 'okno1',   label: 'Окно №1',         criterion: 'Окно' }
  ];
  if (winK >= 2) kuhnyaObjects.push({ key: 'okno2', label: 'Окно №2', criterion: 'Окно' });
  kuhnyaObjects.push({ key: 'radiator1', label: 'Радиатор №1', criterion: 'Радиатор' });
  if (winK >= 2) kuhnyaObjects.push({ key: 'radiator2', label: 'Радиатор №2', criterion: 'Радиатор' });
  kuhnyaObjects.push({ key: 'kanalizaciya', label: 'Канализация', criterion: 'Канализация' });
  kuhnyaObjects.push({ key: 'ventilyaciya', label: 'Вентиляция', criterion: 'Вентиляция' });
  divisions.push({ key: 'kuhnya', title: 'Кухня', objects: kuhnyaObjects });

  divisions.push({
    key: 'su1', title: 'Сан. узел №1',
    objects: [
      { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
      { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
      { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
      { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' },
      { key: 'kanalizaciya', label: 'Канализация', criterion: 'Канализация' },
      { key: 'ventilyaciya', label: 'Вентиляция', criterion: 'Вентиляция' }
    ]
  });

  if (bathrooms >= 2) {
    divisions.push({
      key: 'su2', title: 'Сан. узел №2',
      objects: [
        { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
        { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
        { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
        { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' },
        { key: 'kanalizaciya', label: 'Канализация', criterion: 'Канализация' },
        { key: 'ventilyaciya', label: 'Вентиляция', criterion: 'Вентиляция' }
      ]
    });
  }

  divisions.push({
    key: 'vodosnabzhenie', title: 'Водоснабжение',
    objects: [{ key: 'vodosnabzhenie', label: 'Водоснабжение', criterion: 'Водоснабжение' }]
  });

  if (isYes(wardrobe)) {
    divisions.push({
      key: 'garderobnaya', title: 'Гардеробная',
      objects: [
        { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
        { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
        { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
        { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' }
      ]
    });
  }

  if (isYes(laundry)) {
    divisions.push({
      key: 'prachechnaya', title: 'Прачечная',
      objects: [
        { key: 'steny',   label: 'Стены',           criterion: 'Стены' },
        { key: 'poly',    label: 'Полы',            criterion: 'Полы' },
        { key: 'potolki', label: 'Потолки',         criterion: 'Потолки' },
        { key: 'elektro', label: 'Электроснабжение', criterion: 'Электроснабжение' }
      ]
    });
  }

  divisions.push({
    key: 'lodzhiya', title: 'Лоджия',
    objects: [
      { key: 'obshie',  label: 'Общие замечания', criterion: 'Лоджия. Общие замечания' },
      { key: 'potolki', label: 'Потолки',         criterion: 'Лоджия. Потолки' },
      { key: 'okno',    label: 'Окно',            criterion: 'Окно' }
    ]
  });

  divisions.push({ key: 'dopolnitelno', title: 'Дополнительная информация', objects: [] });

  return { divisions: divisions };
}

function buildFormData(apartment, remarksRulesFull) {
  const structure = buildFormStructure(apartment);
  const rules = remarksRulesFull || {};

  structure.divisions.forEach(div => {
    div.objects.forEach(obj => {
      const answersForType = rules[obj.criterion] || {};
      const variants = [];
      Object.keys(answersForType).forEach(variant => {
        const info = answersForType[variant];
        // Если старый формат (строка) — считаем showInApp = true
        if (typeof info === 'string') {
          variants.push({ variant: variant, text: info, requireVolume: false, unit: '' });
          return;
        }
        if (!info || info.showInApp === false) return;
        variants.push({
          variant: variant,
          text: info.text || '',
          requireVolume: !!info.requireVolume,
          unit: info.unit || ''
        });
      });
      obj.variants = variants;
    });
  });

  return structure;
}

window.localForm = {
  buildFormStructure: buildFormStructure,
  buildFormData: buildFormData
};

// Конструктор: модель состава, не зависит от DOM и сети.
const COMPOSITION_COUNT_LIMIT = 50; // защитный предел для одного правила
const compositionText = v => String(v == null ? '' : v).trim();
const compositionOwn = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const compositionField = (p,n) => String(p).replace(/\{n\}/g,String(n));
function compositionCount(v, flag=false) {
  const t=compositionText(v).toLowerCase();
  if (!t) return null;
  if (['да','yes','true','+','есть'].includes(t)) return 1;
  if (['нет','no','false','-'].includes(t)) return 0;
  if (!/^\d+$/.test(t)) return null;
  const n=Number(t);
  return Number.isSafeInteger(n)&&n<=(flag?1:COMPOSITION_COUNT_LIMIT)?n:null;
}
function compositionMatches(c, form) {
  const a=form.apartmentLocation||{};
  return !!c && c.schemaVersion===1 && c.houseId===form.houseId && c.apartmentId===form.apartmentId && c.kvNumber===identityNumber(form.kvNumber) && ['section','floor','numberOnFloor'].every(k=>c.location && c.location[k]===identityNumber(a[k])) && c.config && c.values && c.remarks;
}
function createInspectionComposition(bundle, form) {
  if(!bundle.config||bundle.config.presentationAvailable!==true)throw new Error('Обновите справочник: нужен новый пакет проектных данных.');
  const house=bundle.houses.find(h=>h.houseId===form.houseId);
  const apt=house&&house.apartments[form.apartmentId];
  if (!apt) throw new Error('В кэше конструктора нет выбранной квартиры. Обновите справочник.');
  const c={schemaVersion:1,houseId:form.houseId,apartmentId:form.apartmentId,kvNumber:apt.kvNumber,location:{section:apt.section,floor:apt.floor,numberOnFloor:apt.numberOnFloor},loadedAt:bundle.loadedAt,config:bundle.config,remarks:bundle.remarks,values:{...apt.values}};
  c.presentationVersion=1;
  validateEvidenceRules(bundle.config);
  c.evidenceSchema=1;
  if(bundle.config.compositionModes&&bundle.config.compositionModes[form.houseId]==='simplified-v1')c.compositionMode='simplified-v1';
  if (!compositionMatches(c,form)) throw new Error('Координаты в кэше конструктора не совпадают. Обновите справочник.');
  // Учитываем изменения полей старого черновика, если обследование ещё не началось.
  const legacy={roomsNum:'Комнат (число)',bathrooms:'Санузлов',wardrobe:'Гардеробная',laundry:'Прачечная',winR1:'Окон в комн. №1',winR2:'Окон в комн. №2',winR3:'Окон в комн. №3',winK:'Окон на кухне'};
  Object.entries(legacy).forEach(([k,f])=>{if(compositionOwn(form.editedFields||{},k))c.values[f]=form.editedFields[k];});
  return c;
}
// Дополнительные проектные данные. Старые снимки V1 не меняют форму.
function compositionMarkField(pattern,n){
  const field=compositionField(pattern,n);
  return field.startsWith('Типы конструкций ')?'Марки конструкций '+field.slice('Типы конструкций '.length):'';
}
function compositionList(value){
  const raw=String(value==null?'':value);
  return raw.trim()?raw.split(';').map(x=>x.trim()):[];
}
function compositionProjectArea(value){
  const raw=compositionText(value);
  if(!/^\d+(?:[.,]\d+)?$/.test(raw))return null;
  const n=Number(raw.replace(',','.'));
  return Number.isFinite(n)&&n>0?n:null;
}
// 2.1.58: значения для построения формы, не запись проектных данных.
function compositionSimplified(c){return c.compositionMode==='simplified-v1';}
function compositionFallback(c,field){
  if(!compositionSimplified(c))return undefined;
  if(field==='Тип кухни')return 'Кухня';
  if(field==='Уборных')return 0;
  if(field==='Лоджий')return 1;
  // Старая форма показывала одно окно при незаполненном количестве.
  if(/^Окон (в комн\. №\d+|на кухне|на лоджии №\d+)$/.test(field))return 1;
  if(field==='Окон в гардеробной')return 0;
  if(field==='Радиаторов в гардеробной'){
    const n=compositionCount(c.values['Окон в гардеробной']);
    return n===null?0:n;
  }
  if(/^Радиаторов (в комн\. №\d+|на кухне)$/.test(field)){
    const n=compositionCount(compositionEffective(c,field.replace('Радиаторов','Окон')));
    return n===null?undefined:n;
  }
  return undefined;
}
function compositionEffective(c,field){
  const raw=c.values[field];
  if(compositionText(raw)!=='')return raw;
  const fallback=compositionFallback(c,field);
  return fallback===undefined?raw:fallback;
}
function compositionWetModel(c,rooms,issues){
  if(c.presentationVersion!==1)return null;
  const wet=rooms.filter(r=>r.roomType==='su'||r.roomType==='ubornaya');
  const items=wet.map(r=>({id:r.id,token:(r.roomType==='su'?'Санузел':'Уборная')+' №'+r.roomIndex,title:r.title}));
  const raw=compositionList(c.values['Порядок мокрых помещений']);
  const areas=compositionList(c.values['Площади мокрых помещений']);
  const areaByToken=new Map();
  // Площадь переносим вместе с проектным помещением, а не с номером обхода.
  raw.forEach((v,i)=>{if(v&&raw.filter(x=>x===v).length===1)areaByToken.set(v,compositionProjectArea(areas[i]));});
  const known=new Set(items.map(x=>x.token));
  const valid=raw.length===items.length&&new Set(raw).size===raw.length&&raw.every(v=>known.has(v));
  const order=valid?raw:(items.length===1?[items[0].token]:Array.from({length:items.length},(_,i)=>known.has(raw[i])&&raw.indexOf(raw[i])===i?raw[i]:''));
  const complete=valid||items.length<=1;
  const simplified=compositionSimplified(c);
  if(!complete&&!simplified)issues.add('Укажите порядок мокрых помещений по часовой стрелке от входа');
  if(complete&&wet.length&&(!simplified||valid)){
    const ordered=order.map((token,i)=>{
      const item=items.find(x=>x.token===token), room=wet.find(r=>r.id===item.id);
      room.displayTitle='Мокрое помещение №'+(i+1);
      room.projectTitle=token;
      room.projectArea=areaByToken.get(token)||null;
      return room;
    });
    let i=0;
    for(let j=0;j<rooms.length;j++)if(wet.includes(rooms[j]))rooms[j]=ordered[i++];
  }
  return {items,order,complete,optional:simplified};
}
function compositionModel(c) {
  const values=c.values, cfg=c.config;
  const simplified=compositionSimplified(c);
  const effective=field=>compositionEffective(c,field);
  const rooms=[], top=new Map(), issues=new Set();
  const activeRooms=cfg.rooms.filter(r=>r.active).sort((a,b)=>a.order-b.order);
  const activeObjects=cfg.objects.filter(r=>r.active).sort((a,b)=>a.order-b.order);
  const glazingTypes=cfg.glazingTypes.filter(r=>r.active);
  const norm=v=>compositionText(v).toLowerCase();
  const conditionOptions=(rules,n)=>{
    const fields=new Map();
    rules.forEach(r=>{if(r.conditionField){const f=compositionField(r.conditionField,n);if(!fields.has(f))fields.set(f,[]);const a=fields.get(f);if(!a.includes(r.conditionValue))a.push(r.conditionValue);}});
    return fields;
  };
  const condition=(r,n)=>!r.conditionField||norm(effective(compositionField(r.conditionField,n)))===norm(r.conditionValue);
  const conditionControls=(rules,n,map)=>{
    for(const [field,options] of conditionOptions(rules,n)){
      map.set(field,{field,label:field,kind:'choice',options,optional:compositionFallback(c,field)!==undefined});
      if(!options.some(v=>norm(v)===norm(effective(field))))issues.add('Уточните: '+field);
    }
  };
  const numberControl=(map,field,label,kind)=>{
    const old=map.get(field);
    if(old && old.kind!==kind)throw new Error('Несовместимые правила поля '+field);
    map.set(field,{field,label,kind,optional:compositionFallback(c,field)!==undefined});
    const count=compositionCount(effective(field),kind==='flag');
    if(count===null)issues.add('Уточните: '+field);
    return count;
  };
  const kitchen=norm(effective('Тип кухни'));
  const studio=kitchen===norm('Кухня-ниша');
  conditionControls(activeRooms,1,top);
  for(const r of activeRooms){
    if(!condition(r,1))continue;
    const field=r.quantity;
    const count=r.source==='Фиксированное'?compositionCount(r.quantity):numberControl(top,field,field,'count');
    if(count===null)continue;
    if(studio&&r.id==='zhk'&&count!==0){issues.add('Для студии число отдельных жилых комнат должно быть 0');continue;}
    for(let n=1;n<=count;n++){
      if(rooms.length>=200)throw new Error('Слишком много помещений. Проверьте количества.');
      const title=r.title+((r.numbering==='Всегда'||r.numbering==='Если несколько'&&count>1)?' №'+n:'');
      const controls=new Map(), types=[], objects=[];
      const rules=activeObjects.filter(o=>o.roomType===r.id);
      conditionControls(rules,n,controls);
      for(const o of rules){
        if(!condition(o,n))continue;
        const field=compositionField(o.quantity,n);
        const count=o.source==='Фиксированное'?compositionCount(o.quantity):numberControl(controls,field,o.glazingField?'Светопрозрачные конструкции':o.label,o.source==='Признак'?'flag':'count');
        if(count===null)continue;
        let typeInfo=null;
        if(o.glazingField){
          const gf=compositionField(o.glazingField,n);
          const raw=compositionText(values[gf]);
          const arr=raw?raw.split(';').map(s=>s.trim()):[];
          const specifiedIds=Array.from({length:count},(_,i)=>{const a=norm(arr[i]);const t=glazingTypes.find(t=>norm(t.id)===a||norm(t.label)===a);return t?t.id:'';});
          const ids=specifiedIds.map((id,i)=>id||(simplified&&!compositionText(arr[i])&&glazingTypes.some(t=>t.id==='window')?'window':''));
          const extra=simplified?arr.slice(count).some(Boolean):arr.length>count;
          if(extra)issues.add(title+': лишние типы конструкций — уточните количество или приведите список к нему');
          if(ids.some(v=>!v))issues.add(title+': выберите тип каждой конструкции');
          typeInfo={field:gf,quantityField:o.source==='Фиксированное'?null:field,ids,extra,options:glazingTypes};
          if(simplified)Object.assign(typeInfo,{optional:true,specifiedIds,rawTypes:arr.slice(0,count)});
          if(c.presentationVersion===1){
            const markField=compositionMarkField(o.glazingField,n);
            if(markField){
              const marks=compositionList(values[markField]);
              typeInfo.markField=markField;
              typeInfo.marks=Array.from({length:count},(_,i)=>marks[i]||'');
              typeInfo.extraMarks=marks.slice(count).some(Boolean);
              if(typeInfo.extraMarks)issues.add(title+': лишние марки СПК — подтвердите обрезку списка');
              if(marks.some(v=>v.length>300||/[\r\n]/.test(v)))issues.add(title+': недопустимая марка СПК');
            }
          }
          types.push(typeInfo);
        }
        objects.push({rule:o,count,typeInfo});
      }
      rooms.push({id:r.id+'_'+n,roomType:r.id,roomIndex:n,title,controls:[...controls.values()],types,objects});
    }
  }
  const wet=compositionWetModel(c,rooms,issues);
  return {top:[...top.values()],rooms,issues:[...issues],wet};
}
window.inspectionComposition = {create:createInspectionComposition,matches:compositionMatches,model:compositionModel,count:compositionCount,effective:compositionEffective,fallback:compositionFallback};
// Динамическая форма: постоянные ключи не зависят от названий и нумерации на экране.
function constructorRoomKey(type,n){
  if(type==='zhk'||type==='su')return type+n;
  if(['koridor','kuhnya','garderobnaya','prachechnaya','lodzhiya'].includes(type))return n===1?type:type+n;
  return 'r_'+type+'_'+n;
}
function constructorObjectKey(type,id,n){
  if(id==='okno')return type==='lodzhiya'&&n===1?'okno':'okno'+n;
  if(id==='radiator')return 'radiator'+n;
  if(n===1&&['vhodnaya_dver','steny','poly','potolki','elektro','shit','seti','ops','kanalizaciya','ventilyaciya','vodosnabzhenie','obshie'].includes(id))return id;
  return 'o_'+id+'_'+n;
}
function constructorVariants(remarks,criterion){
  if(!compositionOwn(remarks,criterion))throw new Error('В снимке правил нет критерия: '+criterion);
  return Object.entries(remarks[criterion]).filter(([,v])=>typeof v==='string'||v&&v.showInApp!==false).map(([variant,v])=>({variant,text:typeof v==='string'?v:(v.text||''),requireVolume:typeof v==='string'?false:!!v.requireVolume,unit:typeof v==='string'?'':(v.unit||'')}));
}
// 2.1.59: правила фотофиксации, сохраняемые в снимке состава.
const EVIDENCE_REASONS={absent:'Маркировка отсутствует',unreadable:'Маркировка нечитаема',inaccessible:'Нет доступа к маркировке'};
function validateEvidenceRules(config){
  if(config.evidenceSchema!==1||!Array.isArray(config.evidenceRules))throw new Error('Обновите справочник: нет правил фотофиксации V1');
  const keys=new Set();
  for(const r of config.evidenceRules){
    if(!r||!['glazing','object'].includes(r.kind)||typeof r.target!=='string'||!/^[a-z][a-z0-9_]*$/.test(r.target)||typeof r.id!=='string'||!/^[a-z][a-z0-9_]{0,39}$/.test(r.id)||typeof r.label!=='string'||!r.label.trim()||r.label.length>120||typeof r.required!=='boolean'||!Number.isSafeInteger(r.min)||r.min<1||r.min>50||typeof r.active!=='boolean')throw new Error('Некорректное правило фотофиксации');
    const k=r.kind+'/'+r.target+'/'+r.id;
    if(keys.has(k))throw new Error('Повтор правила фотофиксации: '+k);keys.add(k);
    if(!(r.kind==='glazing'?config.glazingTypes:config.objects).some(x=>x.id===r.target))throw new Error('Неизвестный тип объекта фотофиксации: '+r.target);
  }
  return true;
}
function evidenceRulesFor(c,o){
  if(c.evidenceSchema!==1)return [];
  const rules=c.config.evidenceRules.filter(r=>r.active&&(r.kind==='glazing'?o.glazingTypeId===r.target:o.objectId===r.target));
  const ids=new Set();
  return rules.map(r=>{if(ids.has(r.id))throw new Error('Конфликт категорий фотофиксации: '+r.id);ids.add(r.id);return {id:r.id,label:r.label,required:r.required,min:r.min};});
}
function evidenceEntries(o,rs,photoKey){
  const rules=o.evidenceRules||[], data=rs.evidence||{};
  if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(id=>!rules.some(r=>r.id===id)))throw new Error('Неизвестная категория фотофиксации');
  const allKeys=new Set();
  return rules.map(r=>{
    const e=Object.prototype.hasOwnProperty.call(data,r.id)?data[r.id]:{photos:[],reason:''};
    if(!e||!Array.isArray(e.photos)||typeof e.reason!=='string'||(e.reason&&!Object.prototype.hasOwnProperty.call(EVIDENCE_REASONS,e.reason)))throw new Error('Некорректная фотофиксация: '+r.label);
    const keys=e.photos.map(p=>{const k=photoKey(p);if(!k||allKeys.has(k))throw new Error('Отсутствующее или повторное фото: '+r.label);allKeys.add(k);return k;});
    if(r.required&&!e.reason&&keys.length<r.min)throw new Error(r.label+': добавьте фото (не менее '+r.min+') или укажите причину');
    return {rule:r,photos:e.photos,reason:e.reason,keys};
  });
}

function buildInspectionConstructorForm(c){
  if(c.evidenceSchema!==undefined){if(c.evidenceSchema!==1)throw new Error("Неизвестная версия фотофиксации");validateEvidenceRules(c.config);}
  const model=compositionModel(c);
  if(model.issues.length)throw new Error('Уточните параметры:\n'+model.issues.join('\n'));
  if(!model.rooms.length)throw new Error('Не сформировано ни одного помещения');
  const roomKeys=new Set(), stateKeys=new Set(), divisions=[];
  for(const room of model.rooms){
    const key=constructorRoomKey(room.roomType,room.roomIndex);
    if(roomKeys.has(key)||key==='dopolnitelno')throw new Error('Повтор ключа помещения: '+key);
    roomKeys.add(key);
    const objects=[];
    for(const entry of room.objects){
      const {rule,count,typeInfo}=entry;
      for(let n=1;n<=count;n++){
        const objectKey=constructorObjectKey(room.roomType,rule.id,n);
        const stateKey=key+'.'+objectKey;
        if(stateKeys.has(stateKey))throw new Error('Повтор ключа объекта: '+stateKey);
        stateKeys.add(stateKey);
        if(stateKeys.size>2000)throw new Error('Слишком много объектов проверки');
        const type=typeInfo?typeInfo.options.find(t=>t.id===typeInfo.ids[n-1]):null;
        if(typeInfo&&!type)throw new Error('Не указан тип конструкции: '+room.title);
        const criterion=type?type.criterion:rule.criterion;
        const numbered=!!type||rule.numbering==='Всегда'||rule.numbering==='Если несколько'&&count>1||count>1;
        const label=(type?type.label:rule.label)+(numbered?' №'+n:'');
        const object={key:objectKey,label,criterion,objectId:rule.id,objectIndex:n,glazingTypeId:type?type.id:null,glazingTypeLabel:type?type.label:null,variants:constructorVariants(c.remarks,criterion)};
        if(typeInfo&&typeInfo.markField)object.glazingMark=typeInfo.marks[n-1]||'';
        const evidenceRules=evidenceRulesFor(c,object);
        if(evidenceRules.length)object.evidenceRules=evidenceRules;
        objects.push(object);
      }
    }
    const division={key,title:room.title,roomType:room.roomType,roomIndex:room.roomIndex,objects};
    if(room.displayTitle)Object.assign(division,{displayTitle:room.displayTitle,projectTitle:room.projectTitle,projectArea:room.projectArea});
    divisions.push(division);
  }
  if(!stateKeys.size)throw new Error('Нет объектов проверки');
  divisions.push({key:'dopolnitelno',title:'Дополнительная информация',objects:[]});
  return {divisions};
}
window.inspectionComposition.buildForm=buildInspectionConstructorForm;
