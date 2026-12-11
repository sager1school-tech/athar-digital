const login = document.querySelector('#login');
const panel = document.querySelector('#panel');
const notice = document.querySelector('#notice');
const requests = document.querySelector('#requests');
let token;
let expiry;

function closePanel() {
  token = undefined;
  clearTimeout(expiry);
  requests.replaceChildren();
  allRows = [];
  panel.hidden = true;
  login.hidden = false;
}
let allRows = [];
const toolbar = document.createElement('div');
toolbar.className = 'request-toolbar';
const count = document.createElement('strong');
const filter = document.createElement('select');
filter.setAttribute('aria-label','تصفية الطلبات');
const statuses = ['جديد','قيد الدراسة','قيد التنفيذ','مكتمل','معتذر عنه'];
for(const s of ['الكل',...statuses]) filter.add(new Option(s,s));
toolbar.append(count,filter);
const stats=document.createElement('div');stats.className='request-stats';requests.before(stats,toolbar);
filter.onchange = refresh;
function refresh(){
 count.textContent = 'عرض الطلبات'; stats.replaceChildren(...['الإجمالي',...statuses].map(s=>{const b=document.createElement('button');b.type='button';b.className='stat-tile';b.setAttribute('aria-pressed',String(filter.value===(s==='الإجمالي'?'الكل':s)));const n=document.createElement('strong');n.textContent=s==='الإجمالي'?allRows.length:allRows.filter(r=>(r.status||'جديد')===s).length;const label=document.createElement('span');label.textContent=s;b.append(n,label);b.onclick=()=>{filter.value=s==='الإجمالي'?'الكل':s;refresh();};return b;}));
 const rows = allRows.filter(r=>filter.value==='الكل'||r.status===filter.value);
 requests.replaceChildren(...rows.map(renderRequest));
 if(!rows.length){const empty=document.createElement('div');empty.className='empty-state';empty.textContent=allRows.length?'لا توجد طلبات بهذه الحالة.':'لا توجد طلبات واردة حتى الآن.';requests.append(empty);}
}
function renderRequest(row) {
 const card=document.createElement('article');card.className='request-card';
 const details=document.createElement('div');
 const title=document.createElement('h3');title.textContent=row.title||'فكرة جديدة';details.append(title);
 if(row.description && row.description.trim()!==String(row.title||'').trim()){const p=document.createElement('p');p.textContent=row.description;details.append(p);}
 const meta=document.createElement('small');
 const date=row.created_at?new Date(row.created_at):null;
 meta.textContent=[row.stage,row.requester_name||row.name||row.submitter_name,date&&!isNaN(date)?date.toLocaleString('ar-SA'):null].filter(Boolean).join(' • ');
 details.append(meta);
 const actions=document.createElement('div');actions.className='request-actions';
 const badge=document.createElement('strong');badge.className='request-status';badge.textContent=row.status||'جديد';actions.append(badge);
 const controls=document.createElement('div');controls.className='request-controls';
 for(const status of statuses.filter(s=>s!=='جديد')){
 const b=document.createElement('button');b.type='button';b.className='request-action';b.dataset.status=status;b.textContent=status;
 b.onclick=async()=>{if(!confirm('تغيير حالة الطلب إلى '+status+'؟'))return;const buttons=controls.querySelectorAll('button');buttons.forEach(x=>x.disabled=true);
 try{const updated=await rpc('status',{session_key:token,request_id:row.id,new_status:status});if(!updated)throw new Error();row.status=status;notice.textContent='حُفظت حالة الطلب.';refresh();}
 catch{notice.textContent='تعذر حفظ الحالة.';}finally{buttons.forEach(x=>x.disabled=false);}};
 controls.append(b);
 }
 const del=document.createElement('button');del.type='button';del.className='request-action delete-action';del.textContent='حذف الطلب';del.onclick=async()=>{if(!confirm('هل تريدين حذف هذا الطلب نهائيًا؟ لا يمكن التراجع.'))return;controls.querySelectorAll('button').forEach(b=>b.disabled=true);try{if(!await rpc('delete',{session_key:token,request_id:row.id}))throw new Error();allRows=allRows.filter(r=>r.id!==row.id);notice.textContent='تم حذف الطلب.';refresh();}catch{notice.textContent='تعذر حذف الطلب.';controls.querySelectorAll('button').forEach(b=>b.disabled=false);}};controls.append(del);actions.append(controls);card.append(details,actions);return card;
}
function rpc(action, payload) {
  return atharApi('/rest/v1/rpc/athar_pin_' + action, {method:'POST', body:JSON.stringify(payload)});
}
let setupKey = new URLSearchParams(location.hash.slice(1)).get('setup');
const pinField = login.elements.pin;
const confirmField = login.elements.confirm;
const button = login.querySelector('button');
function configureForm() {
  document.querySelector('#confirm-label').hidden = !setupKey;
  confirmField.disabled = !setupKey;
  confirmField.required = Boolean(setupKey);
  pinField.autocomplete = setupKey ? 'new-password' : 'current-password';
  button.textContent = setupKey ? 'حفظ الرقم ودخول الإدارة' : 'دخول الإدارة';
}
function digits(value) {
  return value.replace(/[٠-٩]/g, c => String(c.charCodeAt(0)-1632))
    .replace(/[۰-۹]/g, c => String(c.charCodeAt(0)-1776));
}
if (setupKey) {
  history.replaceState(null, '', location.pathname + location.search);
  notice.textContent = 'اختاري رقمًا سرّيًا من ٤ خانات.';
}
configureForm();
login.onsubmit = async event => {
  event.preventDefault();
  const pin = digits(pinField.value);
  if (!/^[0-9]{4}$/.test(pin)) { notice.textContent = 'أدخلي الرقم السرّي من ٤ خانات.'; return; }
  if (setupKey && pin !== digits(confirmField.value)) { notice.textContent = 'الرقمان مختلفان.'; return; }
  button.disabled = true;
  try {
    token = await rpc('login', {pin, setup_key:setupKey});
    if (!token) {
      notice.textContent = setupKey ? 'رابط الإعداد منتهي أو سبق استخدامه.' : 'تعذر الدخول. بعد خمس محاولات انتظري ١٥ دقيقة.';
      return;
    }
    setupKey = null;
    configureForm();
    login.reset();
    const rows = await rpc('requests',{session_key:token});
    allRows = rows; filter.value = "الكل"; refresh();
    notice.textContent = '';
    panel.hidden = false;
    login.hidden = true;
    expiry = setTimeout(() => { closePanel(); notice.textContent = 'انتهت الجلسة.'; }, 30*60*1000);
  } catch { closePanel(); notice.textContent = 'تعذر فتح اللوحة. حاولي الدخول مجددًا.'; }
  finally { button.disabled = false; }
};
document.querySelector('#logout').onclick = async () => {
  const previous = token;
  closePanel();
  notice.textContent = '';
  try { await rpc('logout',{session_key:previous}); }
  catch { notice.textContent = 'أُغلقت الجلسة على هذا الجهاز.'; }
};
