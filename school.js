'use strict';
(()=>{
const $=s=>document.querySelector(s), el=(tag,txt='')=>{const x=document.createElement(tag);x.textContent=txt;return x};
const roles=['المديرة','الوكيلة','الإدارية','المعلمة'],schools=['الابتدائية','الروضة'];
const labels={new:'جديدة',review:'قيد المراجعة',missing:'تحتاج استكمالًا',done:'مكتملة'};
const admin=!!$('#schoolAdmin'),tasks=!!$('#tasksPage'),area=$('#workArea'),msg=$('#workMsg'),popup=$('#workBox');
const hash=new URLSearchParams(location.hash.slice(1)),mode=hash.has('form')?'form':hash.has('follow')?'follow':'',item=hash.get(mode);
const base=new URL('./',location.href).href;
let key='',state,me,sent=false,filter='',currentForm='',timer,serial=0;
const date=t=>new Date(t).toLocaleString('ar-SA-u-ca-gregory',{timeZone:'Asia/Riyadh',dateStyle:'medium',timeStyle:'short'});
const info=(s,err=false)=>{msg.textContent=s;msg.style.color=err?'#992f27':'#086757';if(s)msg.scrollIntoView({block:'nearest'})};
const card=(parent,title)=>{let x=el('div');x.className='work-card';if(title)x.append(el('h3',title));parent.append(x);return x};
const row=parent=>{let x=el('div');x.className='work-row';parent.append(x);return x};
function link(parent,text,url){const x=el('a',text);x.href=url;parent.append(x)}
function reset(){serial++;clearTimeout(timer);popup.close();popup.replaceChildren();area.replaceChildren();info('');state=me=null;key='';if(!admin)sessionStorage.removeItem('school-access')}
function fail(e){
 const text=e.message==='403'||e.message==='401'?'الرابط غير صالح أو انتهى الوصول. اطلبي رابطًا جديدًا.':e.message==='409'?'هذا الاسم مسجل في القسم والدور نفسيهما.':e.message==='400'?'تحققي من البيانات والمرفق وحالة الطلب ثم حدّثي الصفحة.':e.user||'تعذّر إتمام العملية. تحققي من الاتصال ثم حدّثي الصفحة قبل إعادة الإرسال.';
 if(popup.open)popup.querySelector('[role=status]').textContent=text;else info(text,true)
}
function problem(user){throw Object.assign(new Error(),{user})}
async function api(op,p={}){
 const access=admin?token:mode?null:key,stamp=serial;
 const data=await atharApi('/rest/v1/rpc/athar_school',{method:'POST',body:JSON.stringify({op,access_key:access,p})});
 if(stamp!==serial||admin&&access!==token)throw new Error('403');
 return data
}
function btn(parent,text,fn,light=false){
 const b=el('button',text);b.type='button';b.className=light?'wk-light':'wk-go';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){fail(e)}finally{b.disabled=false}};parent.append(b);return b
}
function input(parent,title,kind='text',max=100,required=true){
 const lab=el('label',title),x=el(Array.isArray(kind)?'select':kind==='area'?'textarea':'input');
 if(Array.isArray(kind))for(const o of kind)x.add(new Option(...(Array.isArray(o)?o:[o,o])));
 else if(kind==='area')x.rows=3;else x.type=kind;
 x.required=required;x.maxLength=max;lab.append(x);parent.append(lab);return x
}
function modal(title){
 popup.replaceChildren();const r=row(popup);r.append(el('h2',title));btn(r,'إغلاق',()=>popup.close(),true);
 const body=el('div'),status=el('p');status.setAttribute('role','status');status.style.color='#aa3028';popup.append(body,status);
 if(!popup.open)popup.showModal();return body
}
function form(parent,caption,fn){
 const f=el('form'),button=el('button',caption);button.className='wk-go';button.type='submit';
 f.onsubmit=async e=>{e.preventDefault();if(button.disabled)return;button.disabled=true;try{await fn()}catch(e){fail(e)}finally{button.disabled=false}};
 parent.append(f);return [f,()=>f.append(button)]
}
function showLink(parent,url){
 const x=el('input');x.value=url;x.dir='ltr';x.readOnly=true;x.setAttribute('aria-label','الرابط');x.onclick=()=>x.select();parent.append(x);
 const b=btn(parent,'نسخ الرابط',async()=>{try{await navigator.clipboard.writeText(url);b.textContent='نُسخ الرابط'}catch{x.select();b.textContent='انسخي النص المحدد'}})
}
async function people(){
 const users=await api('people');area.replaceChildren();
 const [f,end]=form(area,'إصدار رابط خاص',async()=>issue('issue',{school:school.value,job:job.value,label:name.value.trim()}));
 const name=input(f,'اسم مختصر أو رمز الموظفة','text',55),school=input(f,'القسم',schools),job=input(f,'الدور',roles);end();
 area.append(el('p','أرسلي الرابط لكل موظفة على انفراد. يمنح حامله صلاحياتها في النظامين. تجديده يبطل الرابط السابق ويحفظ أعمالها.'));
 for(const u of users){
 const x=card(area,u.label+' • '+u.job+' • '+u.school);if(!u.active)x.append(el('p','الوصول موقوف'));
 const r=row(x);btn(r,u.active?'تجديد الرابط':'إعادة التفعيل',()=>{if(confirm('إصدار رابط جديد وإلغاء السابق؟'))return issue('renew',{id:u.id})},true);
 if(u.active)btn(r,'إيقاف الوصول',async()=>{if(confirm('إيقاف وصول هذه الموظفة؟')){await api('revoke',{id:u.id});await people()}},true)
 }
}
async function issue(op,p){
 const r=await api(op,p),x=modal('رابط الموظفة الخاص');
 x.append(el('p','انسخي الرابط الآن، فلن يظهر مرة أخرى. يفتح مَهامي، ومنها يمكن الانتقال إلى قاعدة الأعمال.'));
 showLink(x,base+'mahami.html#key='+r.key);await people()
}
if(admin){
 const d=$('#schoolAdmin');d.ontoggle=()=>{if(d.open&&token)people().catch(fail)};
 new MutationObserver(()=>{if($('#panel').hidden){d.open=false;reset()}else if(location.hash==='#staff'){d.open=true;d.scrollIntoView()}}).observe($('#panel'),{attributes:true,attributeFilter:['hidden']});
 return
}
function compose(x,op,id){
 const [f,end]=form(x,op==='send'?'إرسال إلى الجهة المستلمة':op==='complete'?'إرسال الاستكمال':'تسليم المهمة',async()=>{
 const data={id,note:note.value.trim(),ref:ref?.value.trim()},file=upload.files[0];
 if(!file&&!data.note)problem('أضيفي بيانات أو ملفًا.');
 if(file){
 if(file.size<1||file.size>5242880||!/[.](pdf|docx|xlsx|png|jpg|jpeg)$/i.test(file.name))problem('راجعي نوع الملف وحجمه.');
 data.filename=file.name;data.data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=no;reader.readAsDataURL(file)})
 }
 const receipt=await api(op,data);
 if(mode){area.replaceChildren();card(area,'تم الحفظ • رقم الاستلام '+receipt.code).append(el('p','احتفظي برقم الاستلام للرجوع إليه.'));info('')}
 else{popup.close();await load();info('حُفظ التسليم برقم '+receipt.code)}
 });
 const ref=op==='send'?input(f,'مرجع الإرسال (رمز أو قسم)','text',80):null;
 const note=input(f,'البيانات أو الملاحظات','area',2500,false),upload=input(f,'إرفاق ملف','file',150,false);
 upload.accept='.pdf,.docx,.xlsx,.png,.jpg,.jpeg';f.append(el('small','ملف واحد حتى ٥ ميغابايت. PDF أو DOCX أو XLSX أو صورة PNG أو JPG. لا ترفعي بيانات حساسة.'));end()
}
async function download(id){
 const r=await api('download',{id}),a=el('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(r.data),c=>c.charCodeAt(0))],{type:'application/octet-stream'}));a.download=r.filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function detail(w){
 const h=await api('history',{id:w.id}),x=modal(w.title),owner=w.owner_id===me.id;
 x.append(el('p',w.details),el('small',w.ref+' • '+labels[w.state]+' • '+w.id.slice(0,8).toUpperCase()));
 for(const e of h){
 const block=card(x,({done:'اكتمل',missing:'المطلوب استكماله',send:'الإرسال',submit:'التسليم',complete:'الاستكمال'})[e.kind]);
 block.append(el('small',date(e.created)),el('p',e.note));if(e.filename)btn(block,'تنزيل '+e.filename,()=>download(e.id),true)
 }
 if(!owner&&['new','missing'].includes(w.state))compose(x,'submit',w.id);
 if(owner&&w.state==='review'){
 const note=input(x,'سبب طلب الاستكمال','area',550,false),r=row(x);
 const review=async op=>{
 if(op==='missing'&&!note.value.trim())problem('حددي النواقص أولًا.');
 if(op==='done'&&!confirm('تأكيد اكتمال المطلوب؟'))return;
 await api(op,{id:w.id,note:op==='missing'?note.value.trim():''});popup.close();filter='';await load();
 if(op==='missing'&&w.form_id)await detail(state.work.find(t=>t.id===w.id));else info(op==='done'?'تم اعتماد التسليم.':'أُعيدت المهمة للاستكمال.')
 };
 btn(r,'طلب استكمال',()=>review('missing'),true);btn(r,'اعتماد التسليم',()=>review('done'))
 }
 if(owner&&w.follow){x.append(el('p','أرسلي هذا الرابط للمرسلة فقط. يُغلق بعد الاستكمال.'));showLink(x,base+'original.html#follow='+w.follow)}
}
function create(){
 const x=modal(tasks?'إسناد مهمة':'إنشاء رابط استلام');
 const others=state.people.filter(u=>u.id!==me.id)
 if(tasks&&!others.length){x.append(el('p','لا توجد موظفة أخرى مفعّلة في هذا القسم بعد. أصدري رابطًا للمستهدفة من إدارة أثر رقمي.'));return}
 const [f,end]=form(x,tasks?'إسناد المهمة':'إنشاء رابط',async()=>{
 const result=await api(tasks?'assign':'create',{title:title.value.trim(),details:details.value.trim(),due:due?.value,to:to?.value,unit:unit?.value.trim()});
 popup.close();sent=true;filter='';currentForm='';await load();
 if(!tasks)showLink(modal('رابط الإرسال فقط'),base+'original.html#form='+result);else info('حُفظت المهمة في وارد المستهدفات.')
 });
 const title=input(f,tasks?'عنوان المهمة':'عنوان المتطلب'),details=input(f,'وصف المطلوب','area',1200);
 const due=tasks?input(f,'آخر موعد للتسليم','date'):null;
 const choices=[['اختاري المستهدفات',''],...others.map(u=>[u.label+' • '+u.job,u.id]),...roles.filter(r=>others.some(u=>u.job===r)).map(r=>['كل من تشغل دور '+r,r]),['جميع الزميلات في القسم','all']];
 const to=tasks?input(f,'المستهدفات في '+me.school,choices):null,unit=tasks?null:input(f,'الجهة المستلمة','text',80);
 if(unit)unit.value=me.label+' • '+me.school;
 end()
}
function render(){
 area.replaceChildren();
 const r=row(area);r.append(el('b',me.label+' • '+me.job+' • '+me.school));btn(r,'خروج',()=>{reset();location.reload()},true)
 const tools=row(area);link(tools,tasks?'قاعدة الأعمال بالروابط':'الانتقال إلى مَهامي',tasks?'original.html':'mahami.html');btn(tools,'تحديث',load,true);
 const actions=row(area);
 if(tasks){
 for(const [label,val] of [['مهامي الواردة',false],['مهام أسندتُها',true]])btn(actions,label,()=>{sent=val;filter='';render()},sent!==val);
 btn(actions,'＋ إضافة مهمة',create)
 }else{
 btn(actions,'＋ إنشاء رابط استلام',create);
 if(!currentForm){
 for(const f of state.forms){
 const x=card(area,f.title);x.append(el('p',f.unit+' • '+(f.active?'مفتوح':'مغلق')),el('p',f.instructions));
 if(f.active)showLink(x,base+'original.html#form='+f.id);
 let tools=row(x);
 btn(tools,'الوارد ('+state.work.filter(t=>t.form_id===f.id).length+')',()=>{currentForm=f.id;filter='';render()});
 btn(tools,f.active?'إغلاق الاستلام':'إعادة فتح الاستلام',async()=>{if(confirm('تغيير حالة الاستلام لهذا الرابط وروابط استكماله؟')){await api('toggle',{id:f.id,active:!f.active});await load()}},true);
 }
 if(!state.forms.length)card(area,'لا توجد روابط استلام بعد.');return
 }
 btn(actions,'كل الروابط',()=>{currentForm='';render()},true)
 area.append(el('h2',state.forms.find(f=>f.id===currentForm)?.title))
 }
 const rows=state.work.filter(w=>tasks?!w.form_id&&(sent?w.owner_id===me.id:w.worker===me.id):w.form_id===currentForm)
 const stats=row(area)
 for(const [k,label] of Object.entries({'':'الكل',...labels})){
 if(!tasks&&k==='new')continue;
 btn(stats,label+' '+rows.filter(t=>!k||t.state===k).length,()=>{filter=k;render()},filter!==k)
 }
 const shown=rows.filter(t=>!filter||t.state===filter)
 if(!shown.length)card(area,'لا توجد إرسالات في هذه القائمة.')
 for(const w of shown){
 const x=card(area,tasks?w.title:w.ref);
 const from=state.people.find(u=>u.id===w.owner_id)?.label||'حساب غير نشط'
 x.append(el('p',tasks?(sent?'إلى '+w.ref:'من '+from)+' • التسليم '+w.due:date(w.created)));
 const r=row(x);r.append(el('strong',labels[w.state]));btn(r,w.state==='review'&&w.owner_id===me.id?'مراجعة':w.worker===me.id&&['missing','new'].includes(w.state)?'التسليم':'التفاصيل',()=>detail(w))
 }
}
async function load(){
 const data=await api('list');state=data;me=data.people.find(u=>u.id===data.me);render();clearTimeout(timer);timer=setTimeout(()=>{reset();location.reload()},1800000)
}
function entry(){
 area.replaceChildren();const x=card(area,tasks?'الدخول إلى مَهامي':'إنشاء روابط الاستلام ومتابعة الوارد');
 x.append(el('p','افتحي رابط الموظفة الخاص الصادر من إدارة أثر رقمي، أو الصقيه هنا. لا تشاركي رابطكِ الشخصي في المجموعات.'));
 const [f,end]=form(x,'فتح مساحة العمل',async()=>{const v=field.value.trim().split('#key=').pop();if(!/^[a-f0-9]{64}$/.test(v))problem('تأكدي من رابط الموظفة.');key=v;await load();sessionStorage.setItem('school-access',key);info('')});
 const field=input(f,'رابط الموظفة الخاص','password',300);field.autocomplete='off';end();link(x,'إصدار روابط الموظفات من الإدارة','admin.html#staff')
}
async function start(){
 if(mode){
 const data=await api(mode,{id:item});const x=card(area,data.title);x.append(el('p',mode==='form'?data.unit+' — '+data.instructions:'المطلوب استكماله — '+data.note));compose(x,mode==='form'?'send':'complete',item);return
 }
 key=hash.get('key')||sessionStorage.getItem('school-access');
 if(hash.has('key'))history.replaceState(null,'',location.pathname);
 if(!key){entry();return}
 try{await load();sessionStorage.setItem('school-access',key)}catch(e){reset();entry();fail(e)}
}
window.addEventListener('hashchange',()=>location.reload());
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
start().catch(fail)
})();
