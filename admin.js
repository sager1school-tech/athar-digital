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
  panel.hidden = true;
  login.hidden = false;
}
function renderRequest(row) {
  const card = document.createElement('article');
  card.className = 'info-card';
  for (const [tag, value] of [['h3',row.title], ['p',row.description], ['small',row.stage + ' · ' + row.id]]) {
    const node = document.createElement(tag);
    node.textContent = value;
    card.append(node);
  }
  const select = document.createElement('select');
  select.setAttribute('aria-label','حالة الطلب');
  for (const status of ['جديد','قيد الدراسة','قيد التنفيذ','مكتمل','معتذر عنه']) {
    select.add(new Option(status,status,false,status === row.status));
  }
  const button = document.createElement('button');
  button.className = 'btn btn-navy';
  button.textContent = 'حفظ الحالة';
  button.onclick = async () => {
    button.disabled = true;
    try {
      const updated = await rpc('status', {session_key:token, request_id:row.id, new_status:select.value});
      if (!updated) throw new Error();
      notice.textContent = 'حُفظت حالة الطلب.';
    } catch { notice.textContent = 'تعذر حفظ الحالة.'; }
    finally { button.disabled = false; }
  };
  card.append(select,button);
  return card;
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
  notice.textContent = 'اختاري رقمًا سرّيًا من ٨ إلى ١٦ خانة.';
}
configureForm();
login.onsubmit = async event => {
  event.preventDefault();
  const pin = digits(pinField.value);
  if (!/^[0-9]{8,16}$/.test(pin)) { notice.textContent = 'أدخلي من ٨ إلى ١٦ رقمًا.'; return; }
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
    requests.replaceChildren(...rows.map(renderRequest));
    notice.textContent = rows.length ? '' : 'لا توجد طلبات.';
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
