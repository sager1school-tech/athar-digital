const login = document.querySelector('#login');
const panel = document.querySelector('#panel');
const notice = document.querySelector('#notice');
const requests = document.querySelector('#requests');
let token;
let expiry;

function closePanel() {
  token = undefined;
  hideComparison();
  clearTimeout(expiry);
  requests.replaceChildren();
  allRows = [];
  feedback.hidden = true;
  summary.replaceChildren();
  report.replaceChildren();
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
 card.id = 'request-' + code(row);
 const details=document.createElement('div');
 const title=document.createElement('h3');title.textContent=row.title||'فكرة جديدة';details.append(title);
 const meta = document.createElement('small');
 meta.textContent = requestLabel(row);
 const full = document.createElement('details');
 const toggle = document.createElement('summary');
 toggle.textContent = 'عرض التفاصيل';
 const description = document.createElement('p');
 description.textContent = row.description;
 full.append(toggle, description);
 details.append(meta, full);
 const attachment=document.createElement('button');attachment.type='button';attachment.className='request-action';attachment.textContent='📎 المرفق (إن وجد)';
 attachment.onclick=async()=>{attachment.disabled=true;try{const current=token;const f=await rpc('attachment',{session_key:current,request_id:row.id});if(!token||token!==current)return;if(!f){attachment.textContent='لا يوجد مرفق';return;}const bytes=Uint8Array.from(atob(f.data),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:f.mime}));const link=document.createElement('a');link.href=url;link.download=code(row)+'.'+({'image/jpeg':'jpg','image/png':'png','application/pdf':'pdf'}[f.mime]);link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch{notice.textContent='تعذر تحميل المرفق.';}finally{attachment.disabled=false;}};
 details.append(attachment);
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
 const del=document.createElement('button');del.type='button';del.className='request-action delete-action';del.textContent='حذف الطلب';del.onclick=async()=>{if(!confirm('حذف الطلب '+code(row)+' نهائيًا؟ لا يمكن التراجع.'))return;controls.querySelectorAll('button').forEach(b=>b.disabled=true);try{if(!await rpc('delete',{session_key:token,request_id:row.id}))throw new Error();allRows=allRows.filter(r=>r.id!==row.id);notice.textContent='تم حذف الطلب.';refresh();}catch{notice.textContent='تعذر حذف الطلب.';controls.querySelectorAll('button').forEach(b=>b.disabled=false);}};controls.append(del);actions.append(controls);card.append(details,actions);return card;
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
    const {requests:rows, feedback:ratings} = await rpc('dashboard',{session_key:token});
    showRatings(ratings);
    allRows = rows; filter.value = "الكل"; refresh();
    notice.textContent = '';
    panel.hidden = false;
    login.hidden = true;
    if (location.hash === "#comparison") openComparison();
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches(".request-card")) {
      target.querySelector("details").open = true;
      target.scrollIntoView({block:"center"});
    }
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

const feedback = document.querySelector('#feedback');
const summary = document.querySelector('#summary');
const report = document.querySelector('#report');
const dateFormat = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
  timeZone:'Asia/Riyadh', dateStyle:'medium', timeStyle:'short'
});
function code(row) {
  return 'ATH-' + String(row.request_no).padStart(4,'0');
}
function requestLabel(row) {
  return [code(row),row.stage,dateFormat.format(new Date(row.created_at))].join(' • ');
}
function addText(parent,tag,value) {
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
}
function showRatings(rows) {
  summary.replaceChildren();
  if (!rows.length) {
    addText(summary,'p','لا توجد تقييمات حتى الآن.');
    return;
  }
  for (const program of new Set(rows.map(row => row.program))) {
    const group = rows.filter(row => row.program === program);
    const percentage = predicate => Math.round(100 * group.filter(predicate).length / group.length) + '٪';
    addText(summary,'h3',program + ' · عدد التقييمات ' + group.length);
    addText(summary,'p','الرضا (٤ أو ٥ من ٥) ' + percentage(row => row.satisfaction >= 4));
    addText(summary,'p','متوسط السهولة ' + (group.reduce((sum,row)=>sum+row.ease,0)/group.length).toFixed(1) + ' من ٥');
    addText(summary,'p','أفدن بتوفير الوقت والجهد ولو قليلًا ' + percentage(row => row.saving > 0));
    addText(summary,'p','أجبن بنعم عن تحسّن الجودة ' + percentage(row => row.quality === 'نعم'));
    const timed = group.filter(row=>row.previous_minutes && row.current_minutes);
    if (timed.length) {
      const mean = field => (timed.reduce((total,row)=>total+row[field],0)/timed.length).toFixed(1);
      addText(summary,'p','متوسط الدقائق حسب تقدير المشاركات ('+timed.length+') قبل الاستخدام '+mean('previous_minutes')+' وبعده '+mean('current_minutes'));
    }
    addText(summary,'h4','مقترحات التحسين');
    const comments = group.map(row=>row.suggestion?.trim()).filter(Boolean);
    for (const comment of comments) addText(summary,'p',comment);
    if (!comments.length) addText(summary,'p','لا توجد مقترحات.');
  }
}
document.querySelector('#impact').onclick = () => {
  feedback.hidden = !feedback.hidden;
  if (!feedback.hidden) feedback.scrollIntoView({block:'start'});
};
async function printReport(isImpact) {
  if (!token) return;
  const header = new Image();
  header.src = 'assets/report-header.png';
  try { await header.decode(); }
  catch { notice.textContent = 'تعذر تحميل ترويسة المدرسة. حاولي مجددًا.'; return; }
  if (!token) return;
  report.replaceChildren(header);
  addText(report,'h2',isImpact ? 'أثر رقمي | قياس الأثر ورضا المستفيدات' : 'أثر رقمي | تقرير الطلبات');
  addText(report,'p','تاريخ الإصدار بتوقيت الرياض ' + dateFormat.format(new Date()));
  if (isImpact) {
    report.append(summary.cloneNode(true));
  } else {
    const rows = allRows.filter(row=>filter.value==='الكل'||row.status===filter.value);
    addText(report,'p','الحالة المختارة '+filter.value+' • عدد الطلبات '+rows.length);
    for (const row of rows) {
      const article = document.createElement('article');
      addText(article,'strong',requestLabel(row)+' • '+row.status);
      if (!row.description.startsWith(row.title)) addText(article,'h3',row.title);
      addText(article,'p',row.description);
      report.append(article);
    }
  }
  window.print();
}
window.addEventListener('afterprint',()=>report.replaceChildren());
document.querySelector('#export').onclick = () => printReport(false);
document.querySelector('#print-impact').onclick = () => printReport(true);

const comparisonView = document.querySelector('#comparison');
const docView = document.querySelector('#document-view');
const showDoc = document.querySelector('#open-comparison');
const printDoc = document.querySelector('#print-comparison');
function hideComparison() {
  comparisonView.hidden = true;
  docView.replaceChildren();
}
async function openComparison() {
  const current = token;
  if (!current || showDoc.disabled) return;
  if (!comparisonView.hidden) {
    comparisonView.scrollIntoView({block:'center'});
    return;
  }
  showDoc.disabled = true;
  try {
    const result = await rpc('comparison', {session_key:current});
    if (token !== current) return;
    if (!result?.html) throw new Error();
    const frame = document.createElement('iframe');
    frame.title = 'مقارنة الفكرة والتطوير والتوقيعات';
    frame.setAttribute('sandbox','allow-same-origin allow-modals');
    frame.style.cssText='width:100%;height:75vh;border:0;margin-top:12px;background:white';
    printDoc.disabled = true;
    frame.onload = () => { printDoc.disabled = false; };
    frame.srcdoc = result.html;
    docView.replaceChildren(frame);
    comparisonView.hidden = false;
    comparisonView.style.scrollMarginTop='100px';
    comparisonView.scrollIntoView();
  } catch {
    if (token === current) notice.textContent='تعذر فتح المقارنة. أعيدي تسجيل الدخول وحاولي مجددًا.';
  } finally { showDoc.disabled = false; }
}
showDoc.onclick = openComparison;
document.querySelector('#close-comparison').onclick = hideComparison;
printDoc.onclick = () => {
  const win = docView.firstElementChild?.contentWindow;
  if (token && win) win.print();
};
