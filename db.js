// ================= IndexedDB v4 =================

const DB_NAME = 'osmotr_db';
const DB_VERSION = 4;
const STORE_DRAFTS         = 'drafts';
const STORE_REFERENCE      = 'reference';
const STORE_REMARKS        = 'remarks';
const STORE_MARKS          = 'marks';
const STORE_META           = 'meta';
const STORE_VISITS         = 'visits';
const STORE_PHOTOS         = 'photos';
const STORE_OFFLINE_VISITS = 'offline_visits';
const STORE_SERVER_HISTORY = 'server_history';

const DRAFT_KEY = 'current_draft';

let _dbPromise = null;

function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(new Error('Не удалось открыть IndexedDB'));
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
        db.createObjectStore(STORE_DRAFTS);
      }
      if (!db.objectStoreNames.contains(STORE_REFERENCE)) {
        db.createObjectStore(STORE_REFERENCE);
      }
      if (!db.objectStoreNames.contains(STORE_REMARKS)) {
        db.createObjectStore(STORE_REMARKS);
      }
      if (!db.objectStoreNames.contains(STORE_MARKS)) {
        db.createObjectStore(STORE_MARKS);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
      if (!db.objectStoreNames.contains(STORE_VISITS)) {
        const s = db.createObjectStore(STORE_VISITS, { keyPath: 'clientId' });
        s.createIndex('status', 'status', { unique: false });
        s.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        const s = db.createObjectStore(STORE_PHOTOS, { keyPath: 'photoId' });
        s.createIndex('visitClientId', 'visitClientId', { unique: false });
        s.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_OFFLINE_VISITS)) {
        const s = db.createObjectStore(STORE_OFFLINE_VISITS, { keyPath: 'clientId' });
        s.createIndex('kvNumber', 'kvNumber', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SERVER_HISTORY)) {
        const s = db.createObjectStore(STORE_SERVER_HISTORY, { keyPath: 'clientId' });
        s.createIndex('kv', 'kv', { unique: false });
        s.createIndex('visitedAt', 'visitedAt', { unique: false });
      }
    };
  });
  return _dbPromise;
}

function req(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ================= DRAFTS =================
// Multiple drafts in the existing key/value store; no database reset or upgrade.
const DRAFT_PREFIX = 'draft:';
function draftKey(id) {
  if (typeof id !== 'string' || !id.trim() || id.length > 200) throw new Error('Некорректный ID черновика');
  return DRAFT_PREFIX + id;
}
function sameDraftApartment(a,b) {
  a=a||{}; b=b||{};
  if(!a.houseId || a.houseId!==b.houseId) return false;
  const ai=a.apartmentId||(a.apartment||{}).apartmentId;
  const bi=b.apartmentId||(b.apartment||{}).apartmentId;
  if(ai && bi) return String(ai).toLowerCase()===String(bi).toLowerCase();
  const ak=identityNumber(a.kvNumber), bk=identityNumber(b.kvNumber);
  return !!ak && ak===bk;
}
// All draft mutations use the same transaction scope, including queue transfer.
// A legacy record is migrated atomically under its original ID, never re-keying photos.
async function draftTransaction(work) {
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE_DRAFTS,STORE_VISITS],'readwrite');
    const store=tx.objectStore(STORE_DRAFTS), visits=tx.objectStore(STORE_VISITS);
    let result, failure;
    const abort=e=>{failure=e;try{tx.abort();}catch(_){};};
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(failure||tx.error||new Error('Транзакция черновиков прервана'));
    const legacy=store.get(DRAFT_KEY);
    legacy.onsuccess=()=>{
      try {
        const old=legacy.result;
        if(old===undefined)return run();
        if(!old||!old.form||!old.draftId)throw new Error('Старый черновик без ID. Не удаляйте данные, обратитесь к администратору.');
        const key=draftKey(old.draftId), existing=store.get(key);
        existing.onsuccess=()=>{
          try {
            if(existing.result!==undefined && JSON.stringify(existing.result)!==JSON.stringify(old))throw new Error('Две версии старого черновика. Данные сохранены, требуется сверка.');
            const queued=visits.get(old.draftId);
            queued.onsuccess=()=>{
              try {
                if(queued.result)throw new Error('Старый черновик уже есть в очереди. Требуется сверка, данные не удалены.');
                if(existing.result===undefined)store.add(old,key);
                store.delete(DRAFT_KEY);run();
              }catch(e){abort(e);}
            };
          }catch(e){abort(e);}
        };
      }catch(e){abort(e);}
    };
    function run(){
      const rows=store.getAll();
      rows.onsuccess=()=>{
        try {
          const all=rows.result;
          if(all.some(d=>!d||!d.form||!d.draftId))throw new Error('Некорректная запись черновика. Данные сохранены.');
          work(store,visits,all,v=>{result=v;},abort);
        }catch(e){abort(e);}
      };
    }
  });
}
async function listDrafts() {
  return draftTransaction((s,v,all,done)=>done(all.filter(d=>!d.discardedAt).sort((a,b)=>String(b.savedAt||'').localeCompare(String(a.savedAt||'')))));
}
async function loadDraft(id) {
  draftKey(id);
  return draftTransaction((s,v,all,done)=>done(all.find(d=>d.draftId===id&&!d.discardedAt)||null));
}
async function saveDraft(data) {
  try {
    // Capture data before the first await: subsequent UI edits cannot change this write.
    const d=JSON.parse(JSON.stringify(data));
    const key=draftKey(d.draftId);
    if(!d.form||!d.form.houseId||!identityNumber(d.form.kvNumber)||d.discardedAt)return false;
    return await draftTransaction((s,v,all,done,abort)=>{
      if(all.some(x=>x.draftId===d.draftId&&x.discardedAt)||all.some(x=>x.draftId!==d.draftId&&!x.discardedAt&&sameDraftApartment(x.form,d.form)))return done(false);
      const q=v.get(d.draftId);
      q.onsuccess=()=>{try{if(q.result)return done(false);s.put(d,key);done(true);}catch(e){abort(e);}};
    });
  }catch(e){console.warn('saveDraft:',e);return false;}
}
async function clearDraft(id) {
  // Deliberate soft deletion. Keep photos and the record for administrator recovery;
  // a late autosave cannot resurrect the discarded draft.
  const key=draftKey(id);
  return draftTransaction((s,v,all,done)=>{
    const d=all.find(x=>x.draftId===id&&!x.discardedAt);
    if(!d)return done(false);
    s.put({...d,discardedAt:new Date().toISOString()},key);done(true);
  });
}
async function hasDraft(){return (await listDrafts()).length>0;}

// ================= META =================
async function getMeta(key) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_META, 'readonly');
    const r = tx.objectStore(STORE_META).get(key);
    return await req(r);
  } catch (e) { return null; }
}

async function setMeta(key, value) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put(value, key);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { return false; }
}

function identityText(v) { return String(v == null ? '' : v).trim(); }
function identityNumber(v) {
  const t = identityText(v);
  return /^\d+$/.test(t) && Number.isSafeInteger(Number(t)) && Number(t)>0 ? String(Number(t)) : '';
}
function identityUuid(v) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identityText(v)); }
function identityCandidate(ref, houseId, p) {
  const fail = reason => ({ status: 'confirm', reason });
  const apt = p.apartment || {}, loc = p.apartmentLocation || {};
  const ids = [...new Set([p.apartmentId, apt.apartmentId].map(identityText).filter(Boolean))];
  if (ids.length > 1 || (ids.length && !identityUuid(ids[0]))) return fail('Противоречивый ApartmentID');
  const kv = identityNumber(p.kvNumber);
  if (!houseId || !kv) return fail('Не определены литер или номер квартиры');
  const matches = Object.entries(ref || {}).filter(([key, r]) => identityNumber(key) === kv);
  if (matches.length !== 1) return fail('Квартира не найдена однозначно');
  const r = matches[0][1];
  const apartmentId = identityText(r.apartmentId);
  const location = { section: identityNumber(r.section), floor: identityNumber(r.floor), numberOnFloor: identityNumber(r.numberOnFloor) };
  if (!identityUuid(apartmentId) || Object.values(location).some(x => !x)) return fail('Справочник не содержит подтверждённые ID и координаты');
  if (Object.values(ref).filter(x => identityText(x.apartmentId) === apartmentId).length !== 1 ||
      Object.values(ref).filter(x => Object.keys(location).every(k => identityNumber(x[k]) === location[k])).length !== 1) return fail('Дубли в справочнике');
  if (ids.length && ids[0] !== apartmentId) return fail('ApartmentID не соответствует номеру; требуется проверка администратором');
  const evidence = { section: [loc.section, p.section, apt.section],
    floor: [loc.floor, p.floorNumber, apt.floor, (p.editedFields || {}).floor],
    numberOnFloor: [loc.numberOnFloor, p.floorKvNumber, apt.numberOnFloor] };
  for (const k of Object.keys(location)) {
    if (evidence[k].some(v => identityText(v) && identityNumber(v) !== location[k])) return fail('Сохранённые координаты не совпадают: ' + k);
  }
  return { status: 'resolved', houseId, kvNumber: kv, apartmentId, apartmentLocation: location };
}
function identityApply(p, resolved) {
  // Не меняем состав обследования, ответы, фото и ClientID.
  const l = resolved.apartmentLocation;
  return Object.assign({}, p, { houseId: resolved.houseId, kvNumber: resolved.kvNumber,
    apartmentId: resolved.apartmentId, apartmentLocation: Object.assign({}, l),
    section: l.section, floorNumber: l.floor, floorKvNumber: l.numberOnFloor,
    apartment: Object.assign({}, p.apartment || {}, l, { apartmentId: resolved.apartmentId }) });
}
async function resolveCachedIdentity(p) {
  if (!p || !p.houseId) return { status:'confirm', reason:'Литер не указан' };
  return identityCandidate(await getReference(p.houseId),p.houseId,p);
}
async function findVisitsByApartmentId(houseId, apartmentId) {
  if (!houseId || !identityUuid(apartmentId)) return [];
  const ref = await getReference(houseId);
  return (await getAllVisits()).filter(v => {
    if(v.hidden || !v.payload || v.payload.houseId!==houseId)return false;
    const p=v.payload, id=p.apartmentId||(p.apartment||{}).apartmentId;
    if(id)return id===apartmentId;
    const i=identityCandidate(ref,houseId,p);
    return i.status==='resolved'&&i.apartmentId===apartmentId;
  })
    .sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
}

// ================= REFERENCE =================
async function getReference(houseId) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_REFERENCE, 'readonly');
    const r = tx.objectStore(STORE_REFERENCE).get(houseId || 'all');
    return (await req(r)) || null;
  } catch (e) { return null; }
}
async function setReference(houseId, map) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_REFERENCE, 'readwrite');
    tx.objectStore(STORE_REFERENCE).put(map || {}, houseId || 'all');
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { return false; }
}

// ================= REMARKS =================
async function getRemarks() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_REMARKS, 'readonly');
    const r = tx.objectStore(STORE_REMARKS).get('all');
    return (await req(r)) || null;
  } catch (e) { return null; }
}
async function setRemarks(map) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_REMARKS, 'readwrite');
    tx.objectStore(STORE_REMARKS).put(map || {}, 'all');
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { return false; }
}

// ================= MARKS =================
async function getMarks() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_MARKS, 'readonly');
    const r = tx.objectStore(STORE_MARKS).get('all');
    return (await req(r)) || null;
  } catch (e) { return null; }
}
async function setMarks(map) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_MARKS, 'readwrite');
    tx.objectStore(STORE_MARKS).put(map || {}, 'all');
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { return false; }
}

// ================= VISITS =================
async function addVisit(visit) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_VISITS, 'readwrite');
    tx.objectStore(STORE_VISITS).put(visit);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { console.warn('addVisit:', e); return false; }
}

async function enqueueDraftVisit(visit) {
  if(!visit||!visit.clientId)return false;
  try {
    const item=JSON.parse(JSON.stringify(visit)), key=draftKey(item.clientId);
    return await draftTransaction((s,v,all,done)=>{
      const d=all.find(x=>x.draftId===item.clientId&&!x.discardedAt);
      if(!d||!sameDraftApartment(d.form,item.payload))return done(false);
      v.add(item);s.delete(key);done(true);
    });
  }catch(e){console.warn('enqueueDraftVisit:',e);return false;}
}

async function getVisit(clientId) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_VISITS, 'readonly');
    const r = tx.objectStore(STORE_VISITS).get(clientId);
    return await req(r);
  } catch (e) { return null; }
}

async function updateVisit(clientId, patch) {
  try {
    const existing = await getVisit(clientId);
    if (!existing) return false;
    return await addVisit(Object.assign({}, existing, patch));
  } catch (e) { return false; }
}

async function getAllVisits() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_VISITS, 'readonly');
    const r = tx.objectStore(STORE_VISITS).getAll();
    return (await req(r)) || [];
  } catch (e) { return []; }
}

async function getPendingVisits() {
  const all = await getAllVisits();
  const pending = all.filter(v => !['synced','broken','syncing'].includes(v.status));

  const broken = [];
  for (const v of pending) {
    if (v.status === 'identity_required') continue;
    let ok;
    try { ok = await _visitPhotosIntact(v); }
    catch (e) {
      // A temporary storage read failure is not proof of a missing photograph.
      console.warn('Не удалось проверить локальное хранилище:', e);
      broken.push(v);
      continue;
    }
    if (!ok) {
      broken.push(v);
      await updateVisit(v.clientId, {
        status: 'broken',
        lastError: 'Часть фото отсутствует в локальном хранилище. Осмотр сохранён; обратитесь к администратору.',
        brokenAt: new Date().toISOString()
      });
    }
  }

  if (broken.length) {
    console.warn('[db] getPendingVisits: помечено как broken:', broken.length);
  }

  return pending.filter(v => !broken.some(b => b.clientId === v.clientId));
}

// A photograph is sendable if it has an existing remote URL, or a readable local file.
function inspectionPhotoReferences(payload) {
  const out=[];
  const add=(arr,key)=>{ if(Array.isArray(arr)) for(const photo of arr) out.push({photo,key}); };
  for(const [key,rs] of Object.entries((payload&&payload.results)||{})) {
    add(rs.commonPhotos,key);add(rs.photos,key);
    for(const arr of Object.values(rs.photosByVariant||{})) add(arr,key);
    for(const e of Object.values(rs.evidence||{})) add(e.photos,key);
  }
  add(payload&&payload.extraPhotos,'__extra__');return out;
}
function inspectionRemoteUrl(p) {
  const url=p&&(p.url||(p.remote&&p.remote.url));
  return typeof url==='string' && /^https:\/\/[^\s,]+$/i.test(url) ? url : '';
}
function findSendablePhoto(p,photos) {
  if(inspectionRemoteUrl(p))return true;
  if(!p)return false;
  const matches=photos.filter(x=>p.photoId?x.photoId===p.photoId:p.name&&x.fileName===p.name);
  if(matches.length!==1)return false;
  const x=matches[0];
  return !!((x.status==='uploaded'&&x.remote&&x.remote.fileId&&inspectionRemoteUrl(x))||(x.blob&&x.blob.size>0));
}
async function _visitPhotosIntact(visit) {
  if(!visit||!visit.payload)return true;
  const refs=inspectionPhotoReferences(visit.payload);
  if(!refs.length || refs.every(({photo})=>inspectionRemoteUrl(photo)))return true;
  const photos=await getPhotosForVisit(visit.clientId,true);
  return refs.every(({photo})=>findSendablePhoto(photo,photos));
}

async function getSyncedVisits() {
  const all = await getAllVisits();
  return all.filter(v => v.status === 'synced');
}

async function getVisibleVisits() {
  const all = await getAllVisits();
  return all.filter(v => !v.hidden);
}

async function findVisitsByKv(kvNumber) {
  const all = await getAllVisits();
  const kv = String(kvNumber || '').trim().toLowerCase();
  return all
    .filter(v => !v.hidden && v.payload && String(v.payload.kvNumber || '').trim().toLowerCase() === kv)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

async function hideVisit(clientId) {
  return await updateVisit(clientId, { hidden: true });
}

async function unhideVisit(clientId) {
  return await updateVisit(clientId, { hidden: false });
}

async function deleteVisit(clientId) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_VISITS, 'readwrite');
    tx.objectStore(STORE_VISITS).delete(clientId);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { return false; }
}

async function resetStuckSyncing(maxAgeMinutes) {
  const maxAge = (maxAgeMinutes || 3) * 60 * 1000;
  const now = Date.now();
  const all = await getAllVisits();
  let count = 0;
  for (const v of all) {
    if (v.status === 'syncing') {
      const startedAt = v.syncingStartedAt ? new Date(v.syncingStartedAt).getTime() : 0;
      if (!startedAt || (now - startedAt) > maxAge) {
        await updateVisit(v.clientId, {
          status: 'pending',
          lastError: 'Автосброс: превышено время синхронизации'
        });
        count++;
      }
    }
  }
  if (count > 0) console.log('[db] resetStuckSyncing вернул в pending:', count);
  return count;
}

// ================= OFFLINE VISITS =================
async function saveOfflineVisit(visit) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_OFFLINE_VISITS, 'readwrite');
    tx.objectStore(STORE_OFFLINE_VISITS).put(visit);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { console.warn('saveOfflineVisit:', e); return false; }
}

async function getOfflineVisitsByKv(kv) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_OFFLINE_VISITS, 'readonly');
    const idx = tx.objectStore(STORE_OFFLINE_VISITS).index('kvNumber');
    const r = idx.getAll(String(kv).trim());
    return (await req(r)) || [];
  } catch (e) { return []; }
}

async function getAllOfflineVisits() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_OFFLINE_VISITS, 'readonly');
    const r = tx.objectStore(STORE_OFFLINE_VISITS).getAll();
    return (await req(r)) || [];
  } catch (e) { return []; }
}

async function getAllOfflineVisitsInfo() {
  try {
    const visits = await getAllOfflineVisits();
    const map = {};
    visits.forEach(v => {
      const kv = String(v.kvNumber).trim();
      const date = v.visitedAt ? new Date(v.visitedAt).getTime() : 0;
      if (!map[kv] || date > map[kv].date) {
        map[kv] = { date: date, visitedAt: v.visitedAt };
      }
    });
    return map;
  } catch (e) { return {}; }
}
async function clearAllOfflineVisits() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_OFFLINE_VISITS, 'readwrite');
    tx.objectStore(STORE_OFFLINE_VISITS).clear();
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { 
    console.warn('clearAllOfflineVisits:', e); 
    return false; 
  }
}

// ================= PHOTOS =================
async function addPhoto(photo) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    tx.objectStore(STORE_PHOTOS).put(photo);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { console.warn('addPhoto:', e); return false; }
}

async function getPhoto(photoId) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const r = tx.objectStore(STORE_PHOTOS).get(photoId);
    const photo = await req(r);
    if (!photo) return null;

    if (photo.opfsFileName) {
      const file = await opfsReadFile(photo.opfsFileName);
      if (file) {
        photo.blob = file;
        return photo;
      }
      console.warn('[db] OPFS файл не найден, пробуем ArrayBuffer:', photo.opfsFileName);
    }

    if (photo.photoData && photo.photoType && !photo.blob) {
      photo.blob = new Blob([photo.photoData], { type: photo.photoType });
    }
    return photo;
  } catch (e) { return null; }
}
async function updatePhoto(photoId, patch) {
  try {
    const existing = await getPhoto(photoId);
    if (!existing) return false;
    return await addPhoto(Object.assign({}, existing, patch));
  } catch (e) { return false; }
}

async function getPhotosForVisit(visitClientId, strict = false) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const idx = tx.objectStore(STORE_PHOTOS).index('visitClientId');
    const r = idx.getAll(visitClientId);
    const photos = (await req(r)) || [];
    
    for (const p of photos) {
      if (p.opfsFileName) {
        let file;
        try { file = await opfsReadFile(p.opfsFileName, strict); }
        catch (e) {
          if (!(p.blob && p.blob.size) && !(p.photoData && p.photoType) && !(p.status==='uploaded' && p.remote && p.remote.fileId && inspectionRemoteUrl(p))) throw e;
        }
        if (file) {
          p.blob = file;
          continue;
        }
        console.warn('[db] OPFS файл не найден для', p.photoId, ', пробуем ArrayBuffer');
      }
      
      if (p.photoData && p.photoType && !p.blob) {
        p.blob = new Blob([p.photoData], { type: p.photoType });
      }
    }
    
    return photos;
  } catch (e) { if (strict) throw e; return []; }
}

async function getAllPhotos() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const r = tx.objectStore(STORE_PHOTOS).getAll();
    const photos = (await req(r)) || [];
    
    for (const p of photos) {
      if (p.opfsFileName) {
        const file = await opfsReadFile(p.opfsFileName);
        if (file) {
          p.blob = file;
          continue;
        }
        console.warn('[db] OPFS файл не найден для', p.photoId, ', пробуем ArrayBuffer');
      }
      
      if (p.photoData && p.photoType && !p.blob) {
        p.blob = new Blob([p.photoData], { type: p.photoType });
      }
    }
    
    return photos;
  } catch (e) { return []; }
}

async function deletePhoto(photoId) {
  try {
    const db = await openDB();
    
    const txRead = db.transaction(STORE_PHOTOS, 'readonly');
    const photo = await req(txRead.objectStore(STORE_PHOTOS).get(photoId));
    
    if (photo && photo.opfsFileName) {
      await opfsDeleteFile(photo.opfsFileName);
    }

    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    tx.objectStore(STORE_PHOTOS).delete(photoId);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { 
    console.warn('deletePhoto error:', e);
    return false; 
  }
}

async function getPhotoCountsForVisit(visitClientId) {
  const photos = await getPhotosForVisit(visitClientId);
  return {
    total: photos.length,
    uploaded: photos.filter(p => p.status === 'uploaded').length
  };
}

// ================= СТАТИСТИКА =================
async function getQueueStats() {
  const visits = await getAllVisits();
  const photos = await getAllPhotos();

  return {
    pendingVisits: visits.filter(v => v.status !== 'synced' && v.status !== 'broken' && !v.hidden).length,
    brokenVisits: visits.filter(v => v.status === 'broken' && !v.hidden).length,
    pendingPhotos: photos.filter(p => p.status !== 'uploaded').length,
    totalVisits: visits.length,
    syncedVisits: visits.filter(v => v.status === 'synced').length
  };
}

// ================= PERSISTENT STORAGE =================
async function requestPersistentStorage() {
  try {
    if (!navigator.storage || !navigator.storage.persist) {
      return { supported: false, granted: false };
    }
    const already = await navigator.storage.persisted();
    if (already) {
      await setMeta('persistentStorage', { granted: true, at: Date.now(), already: true });
      return { supported: true, granted: true, already: true };
    }
    const granted = await navigator.storage.persist();
    await setMeta('persistentStorage', { granted: granted, at: Date.now(), already: false });
    return { supported: true, granted: granted, already: false };
  } catch (e) {
    return { supported: false, granted: false, error: String(e && e.message || e) };
  }
}

// ================= UUID =================
function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// ================= ИМЯ ОСМОТРЩИКА =================
async function getUserName() {
  const v = await getMeta('userName');
  return v ? String(v) : '';
}
async function setUserName(name) {
  return await setMeta('userName', String(name || '').trim());
}

// Конструктор: отдельный, целостный пакет в существующем STORE_META.
const INSPECTION_CONSTRUCTOR_CACHE_KEY = 'inspection_constructor_v1';

function validateInspectionConstructorBundle(bundle, references) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  const has = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
  const fail = m => { throw new Error('Конструктор: ' + m); };
  if (!obj(bundle) || bundle.schemaVersion !== 1 || !Number.isFinite(Date.parse(bundle.loadedAt)) || !obj(bundle.config) || bundle.config.schemaVersion !== 1 || !obj(bundle.remarks)) fail('неподдерживаемый пакет');
  const {rooms,objects,glazingTypes} = bundle.config;
  if (![rooms,objects,glazingTypes,bundle.houses].every(x=>Array.isArray(x)&&x.length)) fail('пустые настройки');
  const validId = s => typeof s === 'string' && /^[a-z][a-z0-9_]*$/.test(s);
  const roomIds = new Set(), objectIds = new Set(), typeIds = new Set();
  for (const r of rooms) {
    if (!obj(r) || !validId(r.id) || !r.title || roomIds.has(r.id)) fail('неверный тип помещения');
    roomIds.add(r.id);
  }
  for (const r of objects) {
    if (!obj(r) || !validId(r.id) || !roomIds.has(r.roomType) || !r.label || !has(bundle.remarks,r.criterion) || objectIds.has(r.roomType+'.'+r.id)) fail('неверное правило объекта');
    objectIds.add(r.roomType+'.'+r.id);
  }
  for (const r of glazingTypes) {
    if (!obj(r) || !validId(r.id) || !r.label || !has(bundle.remarks,r.criterion) || typeIds.has(r.id)) fail('неверный тип конструкции');
    typeIds.add(r.id);
  }
  const houseIds = new Set(), apartmentIds = new Set();
  if (bundle.houses.length !== references.length || bundle.config.houseCount !== references.length) fail('не совпадает количество литеров');
  for (const h of bundle.houses) {
    if (!obj(h) || !h.houseId || houseIds.has(h.houseId) || !Array.isArray(h.fields) || !h.fields.length || !h.fields.every(f=>typeof f==='string'&&f) || new Set(h.fields).size!==h.fields.length || !obj(h.apartments)) fail('неверный справочник состава');
    houseIds.add(h.houseId);
    const ref = references.find(r=>r.house.id===h.houseId);
    if (!ref || Object.keys(ref.map).length !== Object.keys(h.apartments).length) fail('не совпадает количество квартир: '+h.houseId);
    for (const [kv,a] of Object.entries(ref.map)) {
      const id = a.apartmentId;
      if (!identityUuid(id) || apartmentIds.has(id.toLowerCase()) || !has(h.apartments,id)) fail('не совпадают ID квартир: '+h.houseId);
      apartmentIds.add(id.toLowerCase());
      const p = h.apartments[id];
      if (!obj(p) || p.kvNumber!==identityNumber(kv) || ['section','floor','numberOnFloor'].some(k=>p[k]!==identityNumber(a[k])) || !obj(p.values) || Object.keys(p.values).length!==h.fields.length || h.fields.some(f=>!has(p.values,f)||!['string','number','boolean'].includes(typeof p.values[f]))) fail('не совпадают координаты или поля состава: '+h.houseId);
    }
  }
  return true;
}

async function getInspectionConstructorCache() {
  return await getMeta(INSPECTION_CONSTRUCTOR_CACHE_KEY);
}

async function updateInspectionConstructorCache(references) {
  const res = await apiGet('getInspectionConstructorBundle', {}, 60000);
  if (!res || res.ok !== true) throw new Error('Не получен пакет конструктора');
  validateInspectionConstructorBundle(res.data,references);
  validateEvidenceRules(res.data.config);
  // Одна транзакция, старый пакет не удаляем перед обновлением.
  const saved = await setMeta(INSPECTION_CONSTRUCTOR_CACHE_KEY, {cachedAt:new Date().toISOString(),bundle:res.data});
  if (!saved) throw new Error('Не удалось сохранить конструктор');
  return res.data.config.rooms.length;
}

// ================= ТИХОЕ ОБНОВЛЕНИЕ СПРАВОЧНИКА =================
let _referenceUpdatePromise = null;

async function silentUpdateReference() {
  if (!navigator.onLine) throw new Error('Нет интернета');
  if (_referenceUpdatePromise) return _referenceUpdatePromise;

  _referenceUpdatePromise = (async () => {
    async function download(action, payload) {
      const res = await apiGet(action, payload, 30000);

      if (!res || res.ok !== true || !res.data) {
        throw new Error(action + ': некорректный ответ сервера');
      }

      return res.data;
    }

    const houses = await download('getHouses');

    if (!Array.isArray(houses) || !houses.length) {
      throw new Error('Не получен список домов');
    }

    const references = [];

    for (const h of houses) {
      if (!h || !h.id) {
        throw new Error('У дома отсутствует ID');
      }

      const map = await download('getReference', {
        houseId: h.id
      });

      const valid = map &&
        typeof map === 'object' &&
        !Array.isArray(map) &&
        Object.keys(map).length > 0 &&
        Object.values(map).every(apt =>
          apt &&
          typeof apt === 'object' &&
          Object.prototype.hasOwnProperty.call(apt, 'floor') &&
          Object.prototype.hasOwnProperty.call(apt, 'numberOnFloor') &&
          Object.prototype.hasOwnProperty.call(apt, 'roomsNum') &&
          identityUuid(apt.apartmentId) && ['section','floor','numberOnFloor'].every(k=>identityNumber(apt[k]))
        );

      if (!valid) {
        throw new Error(
          'Некорректный или пустой справочник: ' + h.name
        );
      }

      references.push({ house: h, map: map });
    }

    const remarks = await download('getRemarksFull');
    const marks = await download('getMarks');
    const version = await download('getVersion');

    const counts = [];

    for (const item of references) {
      if (!await setReference(item.house.id, item.map)) {
        throw new Error(
          'Не удалось сохранить справочник: ' + item.house.name
        );
      }

      counts.push({
        house: item.house.name,
        count: Object.keys(item.map).length
      });
    }

    if (!await setRemarks(remarks)) {
      throw new Error('Не удалось сохранить замечания');
    }

    if (!await setMarks(marks)) {
      throw new Error('Не удалось сохранить марки окон');
    }

    if (!await setMeta('houses_cache', houses)) {
      throw new Error('Не удалось сохранить дома');
    }

    if (!await setMeta('version', version)) {
      throw new Error('Не удалось сохранить версию');
    }

    // Ошибка конструктора не мешает обычному обновлению справочника.
    try {
      const roomCount = await updateInspectionConstructorCache(references);
      counts.constructorUpdate = {ok:true, roomCount};
    } catch (e) {
      counts.constructorUpdate = {ok:false, error:String(e.message || e)};
      console.warn('[constructor]', counts.constructorUpdate.error);
    }

    console.table(counts);

    return counts;

  })().catch(err => {
    console.warn('[sync] silentUpdateReference:', err.message);
    throw err;
  }).finally(() => {
    _referenceUpdatePromise = null;
  });

  return _referenceUpdatePromise;
}

// ================= OPFS =================
async function opfsWriteFile(fileName, blob) {
  try {
    if (!navigator.storage || !navigator.storage.getDirectory) return false;
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return true;
  } catch (e) {
    console.warn('[OPFS] write error:', e);
    return false;
  }
}

async function opfsReadFile(fileName, strict = false) {
  try {
    if (!navigator.storage || !navigator.storage.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(fileName);
    return await fileHandle.getFile();
  } catch (e) {
    console.warn('[OPFS] read error:', e);
    if (strict && e.name !== 'NotFoundError') throw e;
    return null;
  }
}

async function opfsDeleteFile(fileName) {
  try {
    if (!navigator.storage || !navigator.storage.getDirectory) return false;
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(fileName);
    return true;
  } catch (e) {
    console.warn('[OPFS] delete error:', e);
    return false;
  }
}

// ================= ЭКСПОРТ =================
window.db = {
  opfsWriteFile, opfsReadFile, opfsDeleteFile,
  saveDraft, saveOfflineVisit, getOfflineVisitsByKv, getAllOfflineVisits, getAllOfflineVisitsInfo,
  clearAllOfflineVisits, loadDraft, clearDraft, hasDraft, listDrafts, sameDraftApartment,
  getMeta, setMeta,
  getReference, setReference, resolveCachedIdentity, findVisitsByApartmentId,
  getRemarks, setRemarks,
  getMarks, setMarks,
  addVisit, enqueueDraftVisit, getVisit, updateVisit, getAllVisits, getPendingVisits, getSyncedVisits,
  getVisibleVisits, findVisitsByKv, hideVisit, unhideVisit, deleteVisit,
  resetStuckSyncing,
  saveOfflineVisit, getOfflineVisitsByKv, getAllOfflineVisits, getAllOfflineVisitsInfo,
  addPhoto, getPhoto, updatePhoto, getPhotosForVisit, getAllPhotos, deletePhoto,
  getPhotoCountsForVisit,
  getQueueStats,
  uuid,
  getUserName, setUserName,
  evidenceSchema: 1, silentUpdateReference, getInspectionConstructorCache,
  requestPersistentStorage,
  _openDB: openDB
};
