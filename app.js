const KEY='coach-schedule-v1';
const COLORS=['#E8502A','#2F6FED','#1F9D6B','#B6489E','#C98A00','#0E8F9C','#7A5AF8','#5B6B2E'];
const WD=['一','二','三','四','五','六','日'];
const H0=6,H1=23,DUR=60,HH=52;          // 时间轴范围、每节课时长（分钟）、每小时高度
const PLACES=['迈凯健身','浦江镇'];
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const ds=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>ds(new Date());
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const wdi=s=>(pd(s).getDay()+6)%7;               // 周一=0
const weekStart=s=>addDays(s,-wdi(s));
const toMin=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};
const fromMin=m=>`${pad(Math.floor(m/60)%24)}:${pad(m%60)}`;
const md=s=>{const d=pd(s);return `${d.getMonth()+1}月${d.getDate()}日`};
const span=(a,b)=>{const x=pd(a),y=pd(b);return x.getMonth()===y.getMonth()?`${x.getMonth()+1}月${x.getDate()}–${y.getDate()}日`:`${md(a)}–${md(b)}`};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const yuan=n=>'¥'+Number(n||0).toLocaleString('zh-CN');

let db=load();
let ui={tab:'cal',date:today(),sta:'week',staDate:today()};
let form={};

function load(){
  try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&d.students)return d}catch(e){}
  return {students:[],sessions:[],purchases:[]};
}
function save(){localStorage.setItem(KEY,JSON.stringify(db))}
const stu=id=>db.students.find(s=>s.id===id);
const bought=id=>db.purchases.filter(p=>p.sid===id).reduce((a,p)=>a+Number(p.lessons),0);
const isUsed=s=>s.status==='done'||s.status==='noshow';
const used=id=>db.sessions.filter(s=>s.sid===id&&isUsed(s)).length;
const remain=id=>bought(id)-used(id);
const booked=id=>db.sessions.filter(s=>s.sid===id&&s.status==='planned').length;
const dayList=d=>db.sessions.filter(s=>s.date===d).sort((a,b)=>a.start.localeCompare(b.start));
const endOf=s=>fromMin(toMin(s.start)+Number(s.dur||DUR));
// 课时按批次记单价，先买的先用；每节课的课费取它所用那一批的单价
const batches=id=>db.purchases.filter(p=>p.sid===id&&Number(p.lessons)>0);
const bPrice=b=>Number(b.price??stu(b.sid)?.price??0);
function priceAt(id,n){let c=0,last=Number(stu(id)?.price||0);
  for(const b of batches(id)){last=bPrice(b);c+=Number(b.lessons);if(n<=c)return last}return last}
function curBatch(id){let c=0;const n=used(id)+1,bs=batches(id);for(const b of bs){c+=Number(b.lessons);if(n<=c)return{b,left:c-used(id),next:bs[bs.indexOf(b)+1]}}return{b:bs[bs.length-1],left:0}}
const curPrice=id=>priceAt(id,used(id)+1);
function fee(s){
  if(s.price!=null)return Number(s.price);
  if(s.status!=='planned')return 0;
  const q=db.sessions.filter(x=>x.sid===s.sid&&x.status==='planned').sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  return priceAt(s.sid,used(s.sid)+q.indexOf(s)+1);
}

function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)}
function go(t){ui.tab=t;render()}
function render(){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===ui.tab));
  $('fab').style.display=ui.tab==='stu'?'':'none';
  ({cal:renderCal,stu:renderStu,sta:renderSta})[ui.tab]();
}
function fabTap(){openStudentForm()}

/* ---------- 周课表 ---------- */
function renderCal(){
  const ws=weekStart(ui.date),t=today();
  const days=[...Array(7)].map((_,i)=>addDays(ws,i));
  const live=x=>dayList(x).filter(s=>s.status!=='cancel');
  const all=days.flatMap(live);
  $('head').innerHTML=`<div><h1>${span(ws,days[6])}</h1><div class="sub">${pd(ws).getFullYear()}年 · ${all.length?`这一周共 ${all.length} 节`:'点格子排课'}</div></div>
    ${ws!==weekStart(t)?`<button class="link" onclick="ui.date='${t}';render()">回到本周</button>`:''}`;
  let h=`<div class="week"><button class="arr" onclick="shiftWeek(-1)" aria-label="上一周">‹</button>`+
    days.map((x,i)=>{const n=live(x).length;return `<div class="d ${x===t?'today':''}"><small>${x===t?'今天':WD[i]}</small><b>${pd(x).getDate()}</b><i>${n?n+'节':''}</i></div>`}).join('')+
    `<button class="arr" onclick="shiftWeek(1)" aria-label="下一周">›</button></div>`;
  h+=`<div class="wk"><div class="gut" style="height:${(H1-H0)*HH}px">`;
  for(let i=H0+1;i<H1;i++)h+=`<span style="top:${(i-H0)*HH}px">${i}</span>`;
  h+='</div>';
  days.forEach(x=>{h+=`<div class="col ${x===t?'today':''}" onclick="cellTap(event,'${x}')">`;
    for(let i=H0+1;i<H1;i++)h+=`<div class="ln" style="top:${(i-H0)*HH}px"></div>`;
    if(x===t){const n=new Date(),m=n.getHours()*60+n.getMinutes();if(m>=H0*60&&m<H1*60)h+=`<div class="nowl" style="top:${(m/60-H0)*HH}px"></div>`}
    h+=blocks(x)+'</div>'});
  h+='<div class="col"></div></div>';
  $('main').innerHTML=h;
  if(!renderCal.keep){
    const m=all.length?Math.min(...all.map(s=>toMin(s.start))):9*60;
    $('main').scrollTop=Math.max(0,(m/60-H0-.5)*HH);
  }
  renderCal.keep=false;
}
function shiftWeek(n){ui.date=addDays(ui.date,7*n);render()}
function layout(list){
  const out=[];let cl=[],end=-1;
  const flush=()=>{const cols=[];cl.forEach(o=>{let c=cols.findIndex(e=>e<=o.a);if(c<0){c=cols.length;cols.push(0)}cols[c]=o.b;o.col=c});cl.forEach(o=>{o.n=cols.length;out.push(o)});cl=[]};
  list.forEach(s=>{const o={s,a:toMin(s.start),b:toMin(s.start)+Number(s.dur||DUR)};if(cl.length&&o.a>=end){flush();end=-1}cl.push(o);end=Math.max(end,o.b)});
  if(cl.length)flush();return out;
}
function blocks(date){
  return layout(dayList(date)).map(o=>{const s=o.s,st=stu(s.sid)||{name:'已删除',color:'#999'};
    const top=Math.max(0,(o.a/60-H0)*HH),hgt=Math.max(20,(o.b-o.a)/60*HH-2);
    return `<button class="blk ${s.status}" style="--c:${st.color};top:${top+1}px;height:${hgt}px;left:${1+o.col*(100/o.n)}%;width:calc(${100/o.n}% - 2px)" onclick="event.stopPropagation();openSession('${s.id}')">
      <b>${esc(st.name)}</b><span>${s.start}</span><span>${esc((s.place||'').slice(0,2))}</span></button>`}).join('');
}
function cellTap(e,date){
  const y=e.clientY-e.currentTarget.getBoundingClientRect().top;
  const m=Math.min((H1-1)*60,H0*60+Math.floor(y/HH*2)*30);
  openSessionForm({date,start:fromMin(m),fixed:true});
}

/* ---------- 弹层 ---------- */
function sheet(html){$('sheet').innerHTML=html;$('sheet').scrollTop=0;$('app').classList.add('open')}
function closeSheet(){$('app').classList.remove('open');document.activeElement&&document.activeElement.blur()}
const shHead=t=>`<div class="sh-h"><h2>${t}</h2><button class="x" onclick="closeSheet()" aria-label="关闭">✕</button></div>`;
function refresh(){save();renderCal.keep=true;render()}
function chip(k,v,el){form[k]=v;[...el.parentNode.children].forEach(b=>b.classList.toggle('on',b===el))}

/* ---------- 排课 ---------- */
function openSessionForm(o){
  const act=db.students.filter(s=>!s.archived);
  if(!act.length){sheet(shHead('先添加学员')+`<p style="color:var(--sub);margin:0 4px 6px">排课前需要先有学员。</p><button class="btn pri" onclick="openStudentForm()">添加学员</button><button class="btn" onclick="loadDemo()">载入示例数据看看</button>`);return}
  const s=o.id?db.sessions.find(x=>x.id===o.id):null;
  const date=s?.date||o.date||today(),start=s?.start||o.start||'19:00',sid=s?.sid||o.sid||'';
  form={id:s?.id,repeat:0,place:s?.place||PLACES[0],date,fixed:!!o.fixed};
  const times=[];for(let m=H0*60;m<=(H1-1)*60;m+=30)times.push(fromMin(m));
  if(!times.includes(start))times.push(start),times.sort();
  const places=PLACES.includes(form.place)?PLACES:[...PLACES,form.place];
  sheet(shHead(s?'修改这节课':'排课')+`
    <label>学员</label><select class="in" id="f-sid">${sid?'':'<option value="">请选择</option>'}${act.map(x=>`<option value="${x.id}" ${x.id===sid?'selected':''}>${esc(x.name)}（剩 ${remain(x.id)} 节）</option>`).join('')}</select>
    <div class="two"><div><label>日期</label>${form.fixed?`<div class="in ro">${md(date)} 周${WD[wdi(date)]}</div>`:`<input class="in" type="date" id="f-date" value="${date}">`}</div>
      <div><label>开始时间 · 上 60 分钟</label><select class="in" id="f-start">${times.map(x=>`<option ${x===start?'selected':''}>${x}</option>`).join('')}</select></div></div>
    <label>地点</label><div class="chips">${places.map(p=>`<button class="${p===form.place?'on':''}" onclick="chip('place','${esc(p)}',this)">${esc(p)}</button>`).join('')}</div>
    ${s?'':`<label>重复</label><div class="chips">${[[0,'只排这一节'],[4,'每周 · 共 4 节'],[8,'每周 · 共 8 节'],[12,'每周 · 共 12 节']].map(([n,t])=>`<button class="${n===0?'on':''}" onclick="chip('repeat',${n},this)">${t}</button>`).join('')}</div>`}
    <button class="btn pri" onclick="saveSession()">${s?'保存':'确定排课'}</button>`);
}
function clash(date,start,skip){
  const a=toMin(start),b=a+DUR;
  return db.sessions.find(s=>s.id!==skip&&s.date===date&&s.status!=='cancel'&&toMin(s.start)<b&&toMin(s.start)+Number(s.dur||DUR)>a);
}
function saveSession(){
  const sid=$('f-sid').value,date=form.fixed?form.date:$('f-date').value,start=$('f-start').value;
  if(!sid)return toast('请选择学员');
  if(!date)return toast('请选择日期');
  const base={sid,start,dur:DUR,place:form.place};
  const n=form.id?1:(form.repeat||1),dates=[...Array(n)].map((_,i)=>addDays(date,7*i));
  const hits=dates.map(d=>clash(d,start,form.id)).filter(Boolean);
  if(hits.length){const c=hits[0];
    if(!confirm(`${n>1?`有 ${hits.length} 节`:'这节课'}和已排的课时间重叠（${md(c.date)} ${c.start} ${stu(c.sid)?.name||''}）。仍然保存？`))return}
  if(form.id)Object.assign(db.sessions.find(x=>x.id===form.id),base,{date});
  else dates.forEach(d=>db.sessions.push({id:uid(),...base,date:d,status:'planned'}));
  ui.date=date;ui.tab='cal';closeSheet();refresh();
  const left=remain(sid)-booked(sid);
  toast(left<0?`已排课 · 课时不够，还差 ${-left} 节`:(n>1?`已排 ${n} 节`:'已排课'));
}

/* ---------- 课程详情 ---------- */
const ST={planned:['待上课',''],done:['已上课','ok'],cancel:['已请假','warn'],noshow:['爽约 · 已扣课','bad']};
function openSession(id){
  const s=db.sessions.find(x=>x.id===id);if(!s)return;const st=stu(s.sid);
  let h=shHead(esc(st?.name||'已删除学员'))+`<div class="info">
    <div class="row"><div class="g">时间<small>${md(s.date)} 周${WD[wdi(s.date)]}</small></div><div class="v">${s.start}–${endOf(s)}</div></div>
    ${s.place?`<div class="row"><div class="g">地点</div><div>${esc(s.place)}</div></div>`:''}
    ${s.status==='cancel'?'':`<div class="row" onclick="editFee('${id}')"><div class="g">课费</div><div class="v">${yuan(fee(s))}</div><span class="chg">修改</span></div>`}
    <div class="row"><div class="g">状态</div><span class="pill ${ST[s.status][1]}">${ST[s.status][0]}</span></div>
    ${st?`<div class="row"><div class="g">剩余课时</div><div class="v">${remain(st.id)} 节</div></div>`:''}</div>`;
  if(s.status==='planned')h+=`<button class="btn pri" onclick="mark('${id}','done')">完成上课 · 扣 1 节</button>
    <div class="btns"><button class="btn" onclick="mark('${id}','cancel')">学员请假</button><button class="btn" onclick="mark('${id}','noshow')">爽约 · 扣 1 节</button></div>
    <button class="btn" onclick="openSessionForm({id:'${id}'})">改时间</button>`;
  else h+=`<button class="btn" onclick="mark('${id}','planned')">撤销，改回待上课</button>`;
  h+=`<button class="btn txt red" onclick="delSession('${id}')">删除这节课</button>`;
  sheet(h);
}
function mark(id,status){
  const s=db.sessions.find(x=>x.id===id),use=status==='done'||status==='noshow';
  if(!s.fixed){if(use)s.price=priceAt(s.sid,used(s.sid)+1);else delete s.price}   // 上课时记下这一节的课费
  s.status=status;
  closeSheet();refresh();
  toast(isUsed(s)?`已扣 1 节，还剩 ${remain(s.sid)} 节`:status==='cancel'?'已记为请假，不扣课时':'已改回待上课');
}
function editFee(id){
  const s=db.sessions.find(x=>x.id===id),v=prompt('这一节的课费（元）',fee(s));if(v===null)return;
  const n=Number(v);if(v.trim()===''||!(n>=0))return toast('请填写数字');
  s.price=n;s.fixed=true;refresh();openSession(id);toast('已改这一节的课费');
}
function delSession(id){if(!confirm('删除这节课？'))return;db.sessions=db.sessions.filter(x=>x.id!==id);closeSheet();refresh();toast('已删除')}

/* ---------- 学员 ---------- */
function badge(id){const r=remain(id);return r<0?`<span class="pill bad">欠 ${-r} 节</span>`:r===0?'<span class="pill bad">已用完</span>':r<=3?'<span class="pill warn">快用完</span>':''}
function renderStu(){
  const list=db.students.filter(s=>!s.archived).sort((a,b)=>remain(a.id)-remain(b.id));
  const arch=db.students.filter(s=>s.archived),low=list.filter(s=>remain(s.id)<=3).length;
  $('head').innerHTML=`<div><h1>学员</h1><div class="sub">${list.length} 位在练${low?` · ${low} 位该续课`:''}</div></div>`;
  if(!db.students.length){$('main').innerHTML=`<div class="empty"><h3>还没有学员</h3><p>添加学员，填上剩余课数和课单价，就可以开始排课。</p><button class="btn pri" onclick="openStudentForm()">添加学员</button><button class="btn" onclick="loadDemo()">载入示例数据看看</button></div>`;return}
  const item=s=>{const nx=db.sessions.filter(x=>x.sid===s.id&&x.status==='planned'&&x.date>=today()).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0];
    return `<div class="card"><button class="stu" onclick="openStudent('${s.id}')"><div class="ava" style="--c:${s.color}">${esc(s.name.slice(0,1))}</div>
    <div><div class="nm">${esc(s.name)} ${badge(s.id)}</div><div class="mt">${yuan(curPrice(s.id))}/节 · ${nx?`下节课 ${md(nx.date)} ${nx.start}`:'还没排下一节'}</div></div>
    <div class="rt"><b>${remain(s.id)}</b><small>节</small></div></button></div>`};
  $('main').innerHTML=list.map(item).join('')+(arch.length?`<div class="sec">已停练</div>`+arch.map(item).join(''):'');
}
const PK={init:'录入时剩余',adj:'调整',add:'加课'};
function openStudent(id){
  const s=stu(id),cb=curBatch(id);
  const nextNote=cb.next&&bPrice(cb.next)!==bPrice(cb.b)?`<div class="daysum"><span>这个单价还剩 ${cb.left} 节，之后是 ${yuan(bPrice(cb.next))}/节</span></div>`:'';
  const hist=[...db.purchases.filter(p=>p.sid===id).map(p=>({d:p.date,t:'',k:'buy',p})),...db.sessions.filter(x=>x.sid===id).map(x=>({d:x.date,t:x.start,k:'ses',x}))]
    .sort((a,b)=>(b.d+b.t).localeCompare(a.d+a.t));
  sheet(shHead(esc(s.name))+`
    <div class="kpis"><div class="kpi"><small>剩余课时</small><b>${remain(id)}<em>节</em></b></div><div class="kpi"><small>现在的课单价</small><b>${yuan(curPrice(id))}</b></div></div>${nextNote}
    <div class="btns"><button class="btn pri" style="margin-top:0" onclick="openSessionForm({sid:'${id}',date:today()})">排课</button><button class="btn dark" style="margin-top:0" onclick="openPurchase('${id}')">加课时</button></div>
    <div class="sec">记录</div>
    <div class="info">${hist.length?hist.slice(0,80).map(h=>h.k==='buy'
      ?`<div class="row"><div class="g">${PK[h.p.kind]||'加课'} ${h.p.kind==='adj'&&h.p.lessons>0?'+':''}${h.p.lessons} 节<small>${md(h.d)}</small></div>${h.p.lessons>0?`<div class="v">${yuan(bPrice(h.p))}/节</div>`:''}</div>`
      :`<div class="row" onclick="openSession('${h.x.id}')"><div class="g">${md(h.d)} 周${WD[wdi(h.d)]} ${h.t}<small>${esc(h.x.place||'')}</small></div><span class="pill ${ST[h.x.status][1]}">${ST[h.x.status][0]}</span></div>`).join(''):'<div class="row" style="color:var(--sub)">还没有记录</div>'}</div>
    <div class="btns"><button class="btn txt" onclick="openStudentForm('${id}')">编辑资料</button><button class="btn txt" onclick="toggleArch('${id}')">${s.archived?'恢复为在练':'设为停练'}</button></div>`);
}
function openStudentForm(id){
  const s=id?stu(id):null;form={id};
  sheet(shHead(s?'编辑资料':'添加学员')+`
    <label>姓名</label><input class="in" id="s-name" value="${esc(s?.name||'')}" placeholder="学员姓名或称呼">
    <div class="two"><div><label>还剩课数（节）</label><input class="in" id="s-les" type="number" inputmode="numeric" value="${s?remain(id):''}" placeholder="例如 20"></div>
      <div><label>课单价（元 / 节）</label><input class="in" id="s-price" type="number" inputmode="decimal" value="${s?curPrice(id):''}" placeholder="例如 208"></div></div>
    <button class="btn pri" onclick="saveStudent()">保存</button>
    ${s?`<button class="btn txt red" onclick="delStudent('${id}')">删除学员</button>`:''}`);
}
function saveStudent(){
  const name=$('s-name').value.trim();if(!name)return toast('请填写姓名');
  const n=Math.round(Number($('s-les').value)||0),price=Number($('s-price').value)||0;
  let id=form.id;
  if(id){const diff=n-remain(id),cb=curBatch(id),st=stu(id);st.name=name;
    if(cb.b)cb.b.price=price;                       // 改的是正在用的这一批的单价
    if(!cb.b||!cb.next)st.price=price;
    if(diff)db.purchases.push({id:uid(),sid:id,date:today(),lessons:diff,price,kind:'adj'})}
  else{id=uid();db.students.push({id,name,price,color:COLORS[db.students.length%COLORS.length]});
    if(n)db.purchases.push({id:uid(),sid:id,date:today(),lessons:n,price,kind:'init'})}
  save();render();openStudent(id);toast('已保存');
}
function delStudent(id){
  if(!confirm('删除学员会同时删除他的全部课程记录，无法恢复。确定删除？'))return;
  db.students=db.students.filter(s=>s.id!==id);db.sessions=db.sessions.filter(s=>s.sid!==id);db.purchases=db.purchases.filter(p=>p.sid!==id);
  closeSheet();save();render();toast('已删除');
}
function toggleArch(id){const s=stu(id);s.archived=!s.archived;save();render();openStudent(id)}
function openPurchase(id){
  form={sid:id};const s=stu(id);
  sheet(shHead('加课时')+`<p style="margin:0 4px;color:var(--sub)">${esc(s.name)} · 现在剩 ${remain(id)} 节，先上完再用新加的</p>
    <div class="two"><div><label>加几节</label><input class="in" id="p-les" type="number" inputmode="numeric" placeholder="例如 12"></div>
      <div><label>这批的课单价（元 / 节）</label><input class="in" id="p-price" type="number" inputmode="decimal" value="${s.price??''}"></div></div>
    <button class="btn pri" onclick="savePurchase()">保存</button>`);
}
function savePurchase(){
  const n=Math.round(Number($('p-les').value));if(!(n>0))return toast('请填写节数');
  const price=Number($('p-price').value)||0;stu(form.sid).price=price;
  db.purchases.push({id:uid(),sid:form.sid,date:today(),lessons:n,price,kind:'add'});
  save();render();openStudent(form.sid);toast(`已加 ${n} 节`);
}

/* ---------- 统计 ---------- */
function staRange(){
  const d=ui.staDate,t=today();
  if(ui.sta==='day')return{a:d,b:d,title:`${md(d)} 周${WD[wdi(d)]}`,now:d===t?'今天':''};
  if(ui.sta==='week'){const a=weekStart(d),b=addDays(a,6);return{a,b,title:span(a,b),now:a===weekStart(t)?'本周':''}}
  const x=pd(d),a=ds(new Date(x.getFullYear(),x.getMonth(),1)),b=ds(new Date(x.getFullYear(),x.getMonth()+1,0));
  return{a,b,title:`${x.getFullYear()}年${x.getMonth()+1}月`,now:a.slice(0,7)===t.slice(0,7)?'本月':''};
}
function sum(list){const dn=list.filter(isUsed),pl=list.filter(s=>s.status==='planned');
  return{dn:dn.length,fee:dn.reduce((a,s)=>a+fee(s),0),pl:pl.length,pfee:pl.reduce((a,s)=>a+fee(s),0),cc:list.filter(s=>s.status==='cancel').length}}
const between=(a,b)=>db.sessions.filter(s=>s.date>=a&&s.date<=b);
function renderSta(){
  const r=staRange(),ses=between(r.a,r.b),k=sum(ses);
  $('head').innerHTML=`<div><h1>统计</h1></div><div class="seg">${[['day','日'],['week','周'],['month','月']].map(([v,t])=>`<button class="${ui.sta===v?'on':''}" onclick="ui.sta='${v}';render()">${t}</button>`).join('')}</div>`;
  const line=(label,list,small)=>{const x=sum(list);return `<div class="row"><div class="g">${label}<small>${small||''}已上 ${x.dn} 节${x.pl?` · 待上 ${x.pl} 节`:''}</small></div><div class="v">${yuan(x.fee)}</div></div>`};
  let detail='',dt='';
  if(ui.sta==='day'){dt='当天课程';
    detail=ses.sort((a,b)=>a.start.localeCompare(b.start)).map(s=>`<div class="row" onclick="openSession('${s.id}')"><div class="g">${s.start} ${esc(stu(s.sid)?.name||'已删除')}<small>${esc(s.place||'')}</small></div><span class="pill ${ST[s.status][1]}">${ST[s.status][0]}</span><div class="v">${s.status==='cancel'?'—':yuan(fee(s))}</div></div>`).join('');
  }else if(ui.sta==='week'){dt='每天';
    detail=[...Array(7)].map((_,i)=>{const d=addDays(r.a,i);return line(`周${WD[i]} · ${md(d)}`,between(d,d))}).join('');
  }else{dt='每周';
    for(let a=r.a;a<=r.b;){const e=addDays(weekStart(a),6),b=e>r.b?r.b:e;detail+=line(`${pd(a).getDate()}–${pd(b).getDate()}日`,between(a,b));a=addDays(b,1)}
  }
  const by=db.students.map(s=>({s,x:sum(ses.filter(v=>v.sid===s.id))})).filter(o=>o.x.dn||o.x.pl).sort((a,b)=>b.x.fee-a.x.fee||b.x.dn-a.x.dn);
  const low=db.students.filter(s=>!s.archived&&remain(s.id)<=3).sort((a,b)=>remain(a.id)-remain(b.id));
  const none=t=>`<div class="row" style="color:var(--sub)">${t}</div>`;
  $('main').innerHTML=`
    <div class="pnav"><button onclick="shiftSta(-1)" aria-label="往前">‹</button><div><b>${r.title}</b>${r.now?`<small>${r.now}</small>`:`<small><a onclick="ui.staDate=today();render()">回到${{day:'今天',week:'本周',month:'本月'}[ui.sta]}</a></small>`}</div><button onclick="shiftSta(1)" aria-label="往后">›</button></div>
    <div class="kpis">
      <div class="kpi"><small>已上课</small><b>${k.dn}<em>节</em></b></div>
      <div class="kpi"><small>课费</small><b>${yuan(k.fee)}</b></div>
      <div class="kpi"><small>待上课</small><b>${k.pl}<em>节</em></b></div>
      <div class="kpi"><small>待上课费</small><b>${yuan(k.pfee)}</b></div>
    </div>
    ${k.cc?`<div class="daysum"><span>另有请假 ${k.cc} 节，不计课费</span></div>`:''}
    <div class="sec">${dt}</div><div class="card" style="padding:4px 14px">${detail||none('这天没有课')}</div>
    <div class="sec">按学员</div><div class="card" style="padding:4px 14px">${by.length?by.map(o=>`<div class="row"><div class="g">${esc(o.s.name)}<small>已上 ${o.x.dn} 节${o.x.pl?` · 待上 ${o.x.pl} 节`:''}</small></div><div class="v">${yuan(o.x.fee)}</div></div>`).join(''):none('这段时间没有课')}</div>
    <div class="sec">该续课的学员</div>
    <div class="card" style="padding:4px 14px">${low.length?low.map(s=>`<div class="row" onclick="openStudent('${s.id}')"><div class="ava" style="--c:${s.color};width:34px;height:34px;font-size:14px">${esc(s.name.slice(0,1))}</div><div class="g">${esc(s.name)}<small>已排未上 ${booked(s.id)} 节</small></div>${badge(s.id)}<div class="v">${remain(s.id)} 节</div></div>`).join(''):none('课时都还充足')}</div>
    <div class="sec">数据备份</div>
    <div class="card"><div style="font-size:13px;color:var(--sub)">数据只保存在这台手机的浏览器里。换手机或清理浏览器前，请先导出备份。</div>
      <div class="btns"><button class="btn" onclick="exportData()">导出备份</button><button class="btn" onclick="$('imp').click()">导入备份</button></div>
      <input type="file" id="imp" accept=".json,application/json" hidden onchange="importData(this)">
      <button class="btn txt red" onclick="clearAll()">清空全部数据</button></div>`;
}
function shiftSta(n){
  if(ui.sta==='month'){const x=pd(ui.staDate);ui.staDate=ds(new Date(x.getFullYear(),x.getMonth()+n,1))}
  else ui.staDate=addDays(ui.staDate,ui.sta==='week'?7*n:n);
  render();
}
function exportData(){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,1)],{type:'application/json'}));
  a.download=`私教排课备份_${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);toast('已导出');
}
function importData(inp){
  const f=inp.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const d=JSON.parse(r.result);if(!Array.isArray(d.students)||!Array.isArray(d.sessions)||!Array.isArray(d.purchases))throw 0;
    if(!confirm(`备份里有 ${d.students.length} 位学员、${d.sessions.length} 节课。导入会覆盖现在的数据，确定吗？`))return;
    db=d;save();render();toast('已导入')}catch(e){toast('这不是有效的备份文件')}inp.value=''};
  r.readAsText(f);
}
function clearAll(){if(!confirm('清空全部学员和课程记录？此操作无法恢复，建议先导出备份。'))return;db={students:[],sessions:[],purchases:[]};save();render();toast('已清空')}

/* ---------- 示例数据 ---------- */
function loadDemo(){
  const t=today(),ws=weekStart(t),names=[['陈静',24,300],['王磊',12,350],['林小雨',10,350],['赵航',30,280],['周敏',8,400]];
  db={students:[],sessions:[],purchases:[]};
  names.forEach(([name,n,price],i)=>{const id='d'+i;db.students.push({id,name,price,color:COLORS[i]});db.purchases.push({id:uid(),sid:id,date:addDays(t,-20),lessons:n,price,kind:'init'})});
  db.purchases.push({id:uid(),sid:'d4',date:addDays(t,-2),lessons:12,price:420,kind:'add'});db.students[4].price=420;
  const plan=[[0,0,'07:00'],[3,0,'19:00'],[1,1,'12:30'],[4,1,'18:30'],[0,2,'07:00'],[2,2,'10:00'],[3,2,'20:00'],[1,3,'12:30'],[0,4,'07:00'],[4,4,'18:30'],[3,5,'10:00'],[2,5,'15:00'],[1,6,'16:00']];
  for(let w=-2;w<=1;w++)plan.forEach(([si,di,start])=>{const date=addDays(ws,di+w*7),past=date<t,status=past?(w===-1&&di===3?'cancel':'done'):'planned';
    const s={id:uid(),sid:'d'+si,date,start,dur:DUR,place:PLACES[si===2?1:0],status};if(status==='done')s.price=names[si][2];db.sessions.push(s)});
  closeSheet();save();render();toast('已载入示例数据');
}

render();
