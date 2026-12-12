const rating = document.querySelector('#rating');
const reply = rating.querySelector('output');
let feedbackId;
rating.oninput = () => {
  feedbackId = null;
  reply.textContent = '';
};
rating.onsubmit = async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(rating));
  if (Boolean(data.previous_minutes) !== Boolean(data.current_minutes)) {
    reply.textContent = 'أدخلي الوقت قبل الاستخدام وبعده أو اتركي الحقلين فارغين.';
    return;
  }
  for (const key of ['previous_minutes','current_minutes','saving','ease','satisfaction']) {
    data[key] = data[key] === '' ? null : Number(data[key]);
  }
  feedbackId ??= crypto.randomUUID();
  rating.querySelector('fieldset').disabled = true;
  try {
    await atharApi('/rest/v1/rpc/athar_rate', {
      method:'POST', body:JSON.stringify({...data,receipt:feedbackId})
    });
    rating.reset();
    feedbackId = null;
    reply.textContent = 'شكرًا لكِ، حُفظ تقييمكِ.';
  } catch {
    reply.textContent = 'تعذر تأكيد الحفظ. حاولي مرة أخرى.';
  } finally {
    rating.querySelector('fieldset').disabled = false;
  }
};
