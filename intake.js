const form = document.querySelector('#idea-form');
const send = form.querySelector('button');
const result = form.querySelector('output');
let receipt;
form.elements.idea.addEventListener('input', () => form.elements.idea.setCustomValidity(''));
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
  const idea = form.elements.idea;
  idea.value = idea.value.trim();
  const file = form.elements.attachment?.files[0];
  if (file && (!['image/jpeg','image/png','application/pdf'].includes(file.type) || file.size > 5242880 || !file.size)) { result.textContent = 'اختاري صورة JPG أو PNG أو PDF بحجم لا يتجاوز 5 ميجابايت.'; return; }
  if ((!file || idea.value.length) && idea.value.length < 10) {
    idea.setCustomValidity('اكتبي فكرتكِ في عشرة أحرف على الأقل.');
    idea.reportValidity();
    return;
  }
  send.disabled = true;
  receipt ??= crypto.randomUUID();
  try {
    const body = {idea:idea.value,stage:form.elements.stage.value,receipt};
    if(file){body.mime=file.type;body.payload=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});}
    const id=await atharApi('/rest/v1/rpc/'+(file?'athar_submit_attachment':'athar_submit'),{method:'POST',body:JSON.stringify(body)});
    result.textContent = 'حُفظت فكرتكِ. رقم الطلب: ' + id;
    form.reset();
    receipt = undefined;
  } catch {
    result.textContent = 'تعذر تأكيد حفظ الطلب. حاولي مجددًا.';
  } finally { await checkIntake(); }
});
checkIntake();
