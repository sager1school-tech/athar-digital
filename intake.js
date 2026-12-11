const form = document.querySelector('#idea-form');
const send = form.querySelector('button');
const result = form.querySelector('output');
let receipt;
form.addEventListener('change', () => { receipt = undefined; result.textContent = ''; });

async function checkIntake() {
  try {
    const [settings] = await atharApi('/rest/v1/athar_settings?id=eq.1&select=intake_open');
    send.disabled = !settings?.intake_open;
    if (send.disabled) result.textContent = 'استقبال الطلبات متوقف حاليًا.';
  } catch {
    result.textContent = 'تعذر الاتصال. أعيدي تحميل الصفحة للمحاولة.';
  }
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (send.disabled) return;
  send.disabled = true;
  receipt ??= crypto.randomUUID();
  try {
    const id = await atharApi('/rest/v1/rpc/submit_athar_trial', {
      method: 'POST', body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), receipt })
    });
    result.textContent = 'حُفظ طلبك التجريبي. رقم الطلب: ' + id;
    form.reset();
    receipt = undefined;
  } catch {
    result.textContent = 'تعذر تأكيد حفظ الطلب. حاولي مجددًا.';
  } finally { await checkIntake(); }
});
checkIntake();
