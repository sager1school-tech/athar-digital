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
      const updated = await atharApi('/rest/v1/athar_requests?id=eq.' + row.id + '&select=id', {
        method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify({status:select.value})
      },token);
      if (!updated.length) throw new Error();
      notice.textContent = 'حُفظت حالة الطلب.';
    } catch { notice.textContent = 'تعذر حفظ الحالة.'; }
    finally { button.disabled = false; }
  };
  card.append(select,button);
  return card;
}
login.onsubmit = async event => {
  event.preventDefault();
  const button = login.querySelector('button');
  button.disabled = true;
  try {
    const session = await atharApi('/auth/v1/token?grant_type=password', {
      method:'POST', body:JSON.stringify(Object.fromEntries(new FormData(login)))
    });
    login.reset();
    if (session.user?.app_metadata?.athar_role !== 'admin') throw new Error();
    token = session.access_token;
    const rows = await atharApi('/rest/v1/athar_requests?select=id,title,description,stage,status&order=created_at.desc',{},token);
    requests.replaceChildren(...rows.map(renderRequest));
    notice.textContent = rows.length ? '' : 'لا توجد طلبات.';
    panel.hidden = false;
    login.hidden = true;
    expiry = setTimeout(() => { closePanel(); notice.textContent = 'انتهت الجلسة.'; }, session.expires_in * 1000);
  } catch { closePanel(); notice.textContent = 'تعذر فتح اللوحة. يلزم حساب إدارة معتمد.'; }
  finally { button.disabled = false; }
};
document.querySelector('#logout').onclick = async () => {
  const previous = token;
  closePanel();
  notice.textContent = '';
  try { await atharApi('/auth/v1/logout',{method:'POST'},previous); }
  catch { notice.textContent = 'أُغلقت الجلسة على هذا الجهاز.'; }
};
