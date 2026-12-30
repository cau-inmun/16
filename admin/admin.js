(() => {
'use strict';
const el = s => document.querySelector(s);
const page = el('#page'), popup = el('#popup'), panel = el('#panel'), auth = el('#auth');
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const word = (a,l='ko') => typeof a==='object'&&a ? (a[l] || a.ko || a.en || '') : String(a ?? '');
const equal = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const ref = (url,title) => '<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+' ↗</a>';
const pages = {
  awards:['공모전 수상작','medal','수상작'], gallery:['재학생 전시','palette','작품'],
  events:['사업 일정과 공지','calendar','일정·공지'], academic:['학사 일정','books','학사 일정'], stories:['사업 스케치','camera','스케치'],
  home:['첫 화면','diary'], about:['학생회 소개','community'], links:['연결 주소','website']
};
const lists = Object.keys(pages).slice(0,5);
const fields = {
  title:'제목', year:'연도', genre:'장르', contest:'공모전·대회명', prize:'수상 내역', author:'작가명', bio:'작가 소개', body:'본문',
  eligibility:'참여 대상', place:'장소', contact:'문의처', start:'신청 시작', deadline:'신청 마감', date:'행사일', dates:'행사일', type:'구분', from:'시작일', to:'종료일', form:'신청 링크', link:'관련 자료 링크',
  motto:'슬로건',greeting:'인사말',deadlinesTitle:'마감 안내 제목',storiesText:'사업 스케치 안내',awardsText:'수상작 안내',galleryText:'재학생 전시 안내',
  intro:'학생회 소개글', instagram:'학생회 인스타그램', kakaoChannel:'카카오톡 채널', email:'학생회 공개 이메일', exhibitionForm:'재학생 전시 신청 폼'
};
const groups = {
  awards:['title','year','genre','contest','prize','author','bio','body','link'],
  gallery:['title','year','genre','author','bio','body','link'],
  events:['title','start','deadline','dates','place','eligibility','contact','body','form','link'],
  academic:['title','type','from','to'],
  stories:['title','date','body','link'],
  home:['motto','greeting','deadlinesTitle','storiesText','awardsText','galleryText'],
  about:['intro'], links:['instagram','kakaoChannel','email','exhibitionForm']
};
const examples={title:'제목을 입력하세요',genre:'시, 소설, 사진 등',contest:'공모전 이름',prize:'대상, 최우수상 등',author:'익명으로 게시하려면 비워 두세요',body:'학우들에게 전할 내용을 적어 주세요.',bio:'공개에 동의한 내용만 적어 주세요.',place:'장소 또는 온라인',eligibility:'참여할 수 있는 대상',contact:'학생회 공식 연락처'};
const urls=['instagram','kakaoChannel','exhibitionForm','form','link'];
const dates=['start','deadline','date'];
const civil=['from','to'];
const types={academic:'학사',holiday:'공휴일'};
const plain = k=>k==='year'||k==='email'||k==='dates'||k==='type'||civil.includes(k)||urls.includes(k)||dates.includes(k);
let data, session, media, days, dirty=false, busy=false, kind='awards', itemIndex=-1, editing=false;
const isList = ()=>lists.includes(kind);
const step = ()=>pages[kind][0];
const original = ()=>isList()?(data[kind][itemIndex]||{}):data;
const change = ()=>{dirty=true;const state=el('#saveState');if(state)state.textContent='게시 전 변경 사항이 있어요.'};
const firstControl = ()=>el('#main').focus({preventScroll:true});
const note = (html='')=>{el('#notice').hidden=!html;el('#notice').innerHTML=html};
function openDialog(title,html) {
  el('#popupTitle').textContent=title;
  panel.innerHTML=html;
  popup.showModal();
  popup.scrollTop=0;
}
function confirmMove(fn) {
  if(!dirty&&!media?.pending()){fn();return}
  openDialog('작성을 그만둘까요?',`<p>게시하지 않은 내용과 첨부 파일은 사라집니다.</p>
    <div class="bar"><button data-close class="secondary">계속 작성</button><button id="leave" class="danger">작성 취소</button></div>`);
  el('#leave').onclick=()=>{popup.close();fn()};
}
function clear(){
  media?.dispose();media=null;days=null;dirty=false;editing=false;itemIndex=-1;note();
  page.replaceChildren();
}
function navigate(next,mode='default',index=-1) {
  clear();kind=next;navigation();
  window.scrollTo(0,0);
  if(isList()&&mode!=='edit'&&(mode==='list'||data[kind].length))list();
  else editor(index);
  document.title=step()+' · 운율 편집실';
  firstControl();
}
function navigation(){
  el('#nav').innerHTML=Object.entries(pages).map(([key,[title,n]])=>
    (key==='awards'?'<h2>게시물</h2>':key==='home'?'<h2>홈페이지</h2>':'')+
    `<button type="button" data-section="${key}" ${key===kind?'aria-current="page"':''}><img width="26" height="26" src="../assets/diary/${n}.svg?v=2" alt="">${title}${lists.includes(key)?'<span>'+data[key].length+'</span>':''}</button>`
  ).join('');
}
el('#nav').onclick=e=>{
  const b=e.target.closest('button');
  if(!b||busy)return;
  if(b.dataset.section!==kind||editing&&isList())confirmMove(()=>navigate(b.dataset.section));
};
function heading(subtitle,control=''){
  return `<div class="heading"><div><h1>${step()}</h1><p>${esc(subtitle)}</p></div>${control}</div>`;
}
function list(){
  const a=data[kind],noun=pages[kind][2];
  page.innerHTML=heading('홈페이지에 게시한 글을 선택해 수정하거나 내릴 수 있어요.',`<button class="primary" id="new">＋ ${noun} 등록</button>`)+
   (a.length?`<div class="sheet"><label class="search"><img src="../assets/diary/search.svg?v=2" alt="" width="25"><input type="search" id="filter" placeholder="제목이나 작가명으로 찾기" aria-label="게시물 검색"></label><div id="results"></div></div>`:
    '<p class="sheet empty">아직 게시된 글이 없습니다.</p>');
  el('#new').onclick=()=>navigate(kind,'edit');
  if(!a.length)return;
  const norm=v=>String(v).normalize('NFC').toLowerCase().replace(/\s/g,'');
  function filter(){
    const term=norm(el('#filter').value);
    const rows=a.map((x,i)=>[x,i]);
    if(kind==='academic')rows.sort(([x],[y])=>String(x.from).localeCompare(String(y.from)));
    el('#results').innerHTML=rows.map(([x,i])=>{
      if(![x.title,x.author,x.contest].some(f=>['ko','en'].some(lang=>norm(word(f,lang)).includes(term))))return '';
      const meta=[x.year,word(x.author),word(x.prize),types[x.type],x.from&&x.from+(x.to?' ~ '+x.to:''),x.deadline||(x.date&&x.date+(x.dates?.length>1?' 외 '+(x.dates.length-1)+'일':''))].filter(Boolean).join(' · ');
      return `<button class="entry" data-edit="${i}"><span>${esc(word(x.title))}<small>${esc(meta)}</small></span><b>수정 ›</b></button>`;
    }).join('')||'<p class="empty">일치하는 글이 없습니다.</p>';
  }
  el('#filter').oninput=filter;filter();
  el('#results').onclick=e=>{const b=e.target.closest('[data-edit]');if(b)navigate(kind,'edit',Number(b.dataset.edit))};
}
const bilingual=(v,lang)=>v&&typeof v==='object'?v[lang]||'':lang==='ko'?v||'':'';
function dateValue(v){
  if(!v||!v.includes('T'))return v||'';
  const n=Date.parse(v.replace(/(T\d\d:\d\d(:\d\d)?)$/,'$1+09:00'));
  return Number.isFinite(n)?new Date(n+32400000).toISOString().slice(0,16):'';
}
function control(k,item,lang='ko',name=k,label=fields[k]){
  if(k==='dates')return '<div class="field" id="days"></div>';
  const isEn=lang==='en', id=esc(name+(isEn?'-en':''));
  let val=plain(k)?item[k]||'':bilingual(item[k],lang);
  const department=name.startsWith('d-');
  const required=!isEn&&(['title','year','contest','prize','motto','intro','greeting','deadlinesTitle','storiesText','galleryText','awardsText','instagram'].includes(k)||(k==='date'&&kind==='stories')||k==='from'||name.startsWith('p-')||(department&&k==='body'));
  const compact=['genre','year','contest','prize','author','place','contact','eligibility','start','deadline','date','from','to'].includes(k)||(department&&!isEn&&k!=='body');
  const rows=({body:department?3:7,bio:2,intro:3,greeting:2,motto:2})[k];
  let limit=({title:140,motto:80,greeting:64,deadlinesTitle:38,body:40000,bio:800,intro:1200})[k]|| (urls.includes(k)?1500:160);
  const hint=!isEn?(examples[k]||''):'';
  const opt=`id="${id}" name="${id}" ${required?'required':''} ${isEn?'lang="en"':''}`;
  let input;
  if(dates.includes(k)){
    const parts=dateValue(val).split('T');
    input=`<span class="date"><input type="date" ${opt} value="${esc(parts[0])}"><input type="time" aria-label="${label} 시각" id="${id}-time" value="${esc(parts[1])}"></span>`;
  }else if(civil.includes(k)){
    input=`<input type="date" ${opt} value="${esc(val)}">`;
  }else if(k==='type'){
    input=`<select ${opt}>${Object.entries(types).map(([v,n])=>`<option value="${v}"${v===val?' selected':''}>${n}</option>`).join('')}</select>`;
  }else if(k==='year'){
    input=`<input ${opt} type="text" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" title="네 자리 연도" value="${esc(val||new Date(Date.now()+32400000).getUTCFullYear())}">`;
  }else if(rows) input=`<textarea ${opt} rows="${rows}" maxlength="${limit}" placeholder="${hint}">${esc(val)}</textarea>`;
  else if(k==='email') input=`<input type="email" ${opt} value="${esc(val)}" maxlength="254" placeholder="mailto: 없이 이메일 주소만 입력하세요">`;
  else input=`<input type="${urls.includes(k)?'url':'text'}" ${opt} value="${esc(val)}" maxlength="${limit}" placeholder="${k==='kakaoChannel'?'https://pf.kakao.com/_iITuX':urls.includes(k)?'https://':hint}">`;
  return `<div class="field${compact?' half':''}"><label for="${id}">${esc(label)}${isEn?' · EN':''}${required?' <span aria-hidden="true">*</span>':''}</label>${input}</div>`;
}
function departmentInputs(lang){
  if(!Array.isArray(data.departments)||!data.departments.length)return '';
  const ko=lang==='ko';
  const rows=data.departments.map((d,i)=>{
    const prefix='d-'+i+'-';
    return '<details><summary>'+esc(word(d.title,lang)||'국 '+(i+1))+'</summary><div class="grid">'+
      control('title',d,lang,prefix+'title','국 이름')+
      (ko?control('director',d,lang,prefix+'director','국장 이름'):'')+
      control('body',d,lang,prefix+'body','국 소개')+'</div></details>';
  }).join('');
  return '<section class="departments"><h3>국별 소개'+(ko?'':' · EN')+'</h3>'+
    (ko?'<small>홈페이지와 GitHub에 공개해도 되는 국장 이름만 적어 주세요. 비워 두면 이름은 표시되지 않아요.</small>':'')+rows+'</section>';
}
function inputs(lang){
  let html=groups[kind].filter(k=>lang==='ko'||!plain(k)).map(k=>control(k,original(),lang,k,k==='title'&&['awards','gallery'].includes(kind)?'작품 제목':fields[k])).join('');
  if(kind==='about')html+=departmentInputs(lang)+data.pledges.map((p,i)=>control('title',p,lang,'p-'+i+'-title','공약 '+(i+1)+' 제목')+control('body',p,lang,'p-'+i+'-body','공약 '+(i+1)+' 내용')).join('');
  return '<div class="grid">'+html+'</div>';
}
function editor(index) {
  itemIndex=index;editing=true;
  const editingPost=isList()&&index>=0;
  const hints={awards:'수상 정보와 작품을 올리면 연도·장르·수상 내역으로 찾을 수 있어요.',gallery:'학우가 공개에 동의한 작품과 작가 소개를 올려 주세요.',events:'한국 시간 기준이에요. 마감 시각을 비우면 해당 날짜의 자정 직전까지 접수해요. 행사일은 여러 날을 고를 수 있어요.',academic:'하루 일정이면 종료일을 비워 두세요. 한 달 넘게 이어지는 일정은 달력에 시작일과 마지막 날만 표시돼요.',stories:'행사 날짜와 사진, 현장의 이야기를 담아 주세요.',home:'슬로건은 학생회 소개에도 함께 반영돼요. 두 줄로 적으면 읽기 좋아요.',about:'학생회 소개글과 국별 소개, 네 가지 공약을 편집할 수 있어요.',links:'카카오톡 채널, 공개 이메일, 재학생 전시 신청 폼은 비워 두면 해당 항목이 홈페이지에서 숨겨져요.'};
  page.innerHTML=heading(hints[kind],isList()&&data[kind].length?'<button type="button" class="secondary" id="back">목록으로</button>':'')+
    `<form id="edit" autocomplete="off" novalidate>
      <section class="sheet">
       <div class="sheetHead"><h2>${isList()?pages[kind][2]+(editingPost?' 수정':' 등록'):'내용 수정'}</h2><small>* 필수 항목</small></div>
       ${inputs('ko')}
       ${kind==='links'?'':'<details class="english"><summary>영문도 입력하기 <small>비워 두면 한국어로 표시돼요.</small></summary>'+inputs('en')+'</details>'}
      </section>
      ${isList()&&kind!=='academic'?'<section class="sheet"><h2>첨부 파일</h2><div id="media"></div></section>':''}
      <div class="actions">
        ${editingPost?'<button type="button" class="text remove" id="remove">게시물 내리기</button>':'<span id="saveState">이 탭에서만 작성 중</span>'}
        <button class="secondary" type="button" id="preview">미리보기</button>
        <button class="primary" type="submit">${editingPost||!isList()?'수정 게시':'게시하기'}</button>
      </div>
      <p id="problem" role="alert" class="error"></p>
    </form>`;
  if(el('#back'))el('#back').onclick=()=>confirmMove(()=>navigate(kind,'list'));
  if(el('#remove'))el('#remove').onclick=()=>begin(true);
  const form=el('#edit');
  form.oninput=change;
  form.onsubmit=e=>{e.preventDefault();begin(false)};
  el('#preview').onclick=()=>{if(ready(false))preview()};
  if(el('#days'))days=mountDays(el('#days'),original(),change);
  if(el('#media'))media=window.mountMedia(el('#media'),{item:original(),kind,onChange:change});
}

// Pick any number of days for one event: single days, neighbouring days, or a whole weekday of the month.
function mountDays(root,item,onChange){
  const listed=(Array.isArray(item.dates)&&item.dates.length?item.dates:[item.date]).map(dateValue).filter(Boolean);
  const chosen=new Set(listed.map(s=>s.slice(0,10)));
  const names=[...'일월화수목금토'];
  const today=new Date(Date.now()+32400000).toISOString().slice(0,10);
  const iso=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
  const say=s=>Number(s.slice(5,7))+'월 '+Number(s.slice(8))+'일('+names[new Date(s).getUTCDay()]+')';
  let shown=([...chosen].sort()[0]||today).slice(0,7), focus='';
  root.innerHTML=`<span id="daysLabel">행사일 <small>날짜를 누르면 선택되고 다시 누르면 빠져요. 요일을 누르면 그달의 같은 요일을 한꺼번에 고를 수 있어요.</small></span>
    <div class="days" role="group" aria-labelledby="daysLabel">
      <div class="daysBar"><button type="button" data-move="-1" aria-label="이전 달">‹</button><b aria-live="polite"></b><button type="button" data-move="1" aria-label="다음 달">›</button></div>
      <div class="daysGrid"></div>
      <div class="daysPicked"><p role="status"></p><label>시작 시각 <small>선택한 날에 모두 적용돼요.</small><input type="time" id="days-time" value="${esc(listed.find(s=>s.includes('T'))?.slice(11,16)||'')}"></label></div>
    </div>`;
  const grid=root.querySelector('.daysGrid');
  const inMonth=()=>{const [y,m]=shown.split('-').map(Number);return Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>iso(y,m-1,i+1))};
  function paint(){
    const all=inMonth(), blank=new Date(all[0]).getUTCDay();
    if(!all.includes(focus))focus=all.find(d=>chosen.has(d))||(all.includes(today)?today:all[0]);
    root.querySelector('.daysBar b').textContent=Number(shown.slice(0,4))+'년 '+Number(shown.slice(5))+'월';
    grid.innerHTML=names.map((n,i)=>{
      const same=all.filter(d=>new Date(d).getUTCDay()===i);
      return `<button type="button" class="week" data-week="${i}" aria-pressed="${same.every(d=>chosen.has(d))}" aria-label="이달 ${n}요일 모두">${n}</button>`;
    }).join('')+'<span></span>'.repeat(blank)+all.map(d=>
      `<button type="button" data-day="${d}" tabindex="${d===focus?0:-1}" aria-pressed="${chosen.has(d)}" aria-label="${say(d)}"${d===today?' aria-current="date"':''}>${Number(d.slice(8))}</button>`).join('');
    const list=[...chosen].sort();
    root.querySelector('.daysPicked p').innerHTML=list.length?'<b>'+list.length+'일 선택</b> '+list.map(d=>
      `<button type="button" class="chip" data-drop="${d}" aria-label="${say(d)} 빼기">${(d.slice(0,4)!==list[0].slice(0,4)?d.slice(0,4)+'년 ':'')+say(d)} ×</button>`).join(''):'선택한 날이 없어요.';
  }
  const toMonth=(n)=>{const [y,m]=shown.split('-').map(Number);shown=iso(y,m-1+n,1).slice(0,7);paint()};
  root.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.move){toMonth(Number(b.dataset.move));return}
    if(b.dataset.week){
      const same=inMonth().filter(d=>new Date(d).getUTCDay()===Number(b.dataset.week)), full=same.every(d=>chosen.has(d));
      same.forEach(d=>full?chosen.delete(d):chosen.add(d));
      paint();grid.querySelector('[data-week="'+b.dataset.week+'"]').focus();
    }else if(b.dataset.drop){
      chosen.delete(b.dataset.drop);paint();(root.querySelector('.chip')||grid.querySelector('[tabindex="0"]')).focus();
    }else{
      focus=b.dataset.day;
      if(!chosen.delete(focus))chosen.add(focus);
      paint();grid.querySelector('[tabindex="0"]').focus();
    }
    onChange();
  };
  grid.onkeydown=e=>{
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key], from=e.target.dataset.day;
    if(!step||!from)return;
    e.preventDefault();
    focus=new Date(Date.parse(from)+step*86400000).toISOString().slice(0,10);
    shown=focus.slice(0,7);paint();grid.querySelector('[tabindex="0"]').focus();
  };
  paint();
  return {read(){const time=readField('days-time');return [...chosen].sort().map(d=>time?d+'T'+time+'+09:00':d)}};
}

function readField(id){return el('#'+id).value.trim()}
function readPair(id){return {ko:readField(id),en:readField(id+'-en')}}
function draft(){
  const patch={};
  for(const key of groups[kind]){
    if(key==='dates'){
      // Keep the first day in date as well, so older copies of the page can still read the event.
      patch.dates=days.read();
      patch.date=patch.dates[0]||'';
    }else if(dates.includes(key)){
      const d=readField(key),t=readField(key+'-time');
      patch[key]=d&&t ? d+'T'+t+'+09:00' : d;
    }else patch[key]=plain(key)?readField(key):readPair(key);
  }
  if(kind==='about'){
    patch.pledges=data.pledges.map((p,i)=>({...p,title:readPair('p-'+i+'-title'),body:readPair('p-'+i+'-body')}));
    if(Array.isArray(data.departments))patch.departments=data.departments.map((d,i)=>({
      ...d,title:readPair('d-'+i+'-title'),body:readPair('d-'+i+'-body'),director:readField('d-'+i+'-director')
    }));
  }
  const attachments=media?.read();
  if(attachments)Object.assign(patch,attachments.fields);
  return {patch,files:attachments?.files||[],urlFor:attachments?.urlFor};
}
function problem(msg){
  const p=el('#problem');
  p.textContent=msg;
  if(msg)p.scrollIntoView({block:'nearest'});
  return false;
}
function ready(validate=true){
  problem('');
  if(media?.pending())return problem('파일 확인이 끝나면 다시 시도해 주세요.');
  if(!validate)return true;
  const form=el('#edit');
  const invalid=(node,msg)=>{
    for(let details=node.closest('details');details;details=details.parentElement?.closest('details'))details.open=true;
    node.setCustomValidity(msg);node.reportValidity();
    node.setCustomValidity('');return false;
  };
  for(const field of form.elements){
    if(!field.willValidate)continue;
    if(field.required&&!field.value.trim())return invalid(field,'이 항목을 입력해 주세요.');
    if(!field.validity.valid)return invalid(field,field.validationMessage);
  }
  for(const k of urls){
    const control=el('#'+k);
    if(!control||!control.value.trim())continue;
    let u;
    try{u=new URL(control.value)}catch{}
    if(!u||u.protocol!=='https:'||u.username||u.password)return invalid(control,'https://로 시작하는 공개 주소를 입력해 주세요.');
    if(k==='instagram'&&(!/^(www\.|m\.)?instagram\.com$/i.test(u.hostname)||!/^\/[a-z0-9_.]{1,30}\/?$/i.test(u.pathname)))
      return invalid(control,'인스타그램 프로필 주소를 입력해 주세요.');
    if(k==='kakaoChannel'&&!/^https:\/\/pf\.kakao\.com\/[a-z0-9_-]+\/?$/i.test(control.value.trim()))
      return invalid(control,'https://pf.kakao.com/_iITuX 형식의 카카오톡 채널 주소를 입력해 주세요.');
  }
  if(kind==='links'&&readField('email')&&!/^[^\s@?#%]+@[^\s@?#%]+\.[^\s@?#%]+$/.test(readField('email')))
    return invalid(el('#email'),'mailto: 없이 공개할 이메일 주소만 입력해 주세요.');
  for(const k of dates)if(el('#'+k)&&readField(k+'-time')&&!readField(k))return invalid(el('#'+k),'시각과 함께 날짜를 입력해 주세요.');
  if(kind==='events'){
    const {patch:x}=draft(),end=x.deadline||x.dates.at(-1);
    if(!x.dates.length&&readField('days-time'))return invalid(el('#days-time'),'시각과 함께 행사일을 골라 주세요.');
    if(x.form&&!x.deadline)return invalid(el('#deadline'),'신청 링크를 표시하려면 마감일을 입력해 주세요.');
    if(x.start&&end&&(x.start.split('+')[0]>(end.includes('T')?end.split('+')[0]:end+'T23:59')))
      return invalid(el('#start'),'시작일은 마감일이나 행사일보다 늦을 수 없습니다.');
  }
  if(kind==='academic'&&readField('to')&&readField('to')<readField('from'))return invalid(el('#to'),'종료일은 시작일보다 빠를 수 없습니다.');
  if(!dirty&&(!isList()||itemIndex>=0))return problem('변경한 내용이 없습니다.');
  return true;
}
function preview(){
  const {patch:x,urlFor}=draft();
  openDialog('게시 전 미리보기','<div id="langs"><button data-lang="ko">한국어</button><button data-lang="en">English</button></div><article id="sample"></article><div class="bar"><button class="secondary" data-close>편집으로 돌아가기</button></div>');
  function show(lang){
    for(const b of panel.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
    const text=a=>esc(word(a,lang));
    const line=(title,v)=>word(v,lang)?'<div class="line"><b>'+title+'</b><p>'+text(v)+'</p></div>':'';
    const result=[];
    if(isList())result.push('<small>'+step()+'</small><h3>'+(text(x.title)||'제목 미입력')+'</h3>');
    for(const k of groups[kind]){
      if(k==='title')continue;
      if(k==='body')result.push('<p class="prose">'+text(x[k])+'</p>');
      else if(k==='dates')result.push(line(fields[k],x.dates.map(d=>d.replace('T',' ').replace('+09:00','')).join(', ')));
      else if(k==='type')result.push(line(fields[k],types[x[k]]));
      else if(dates.includes(k))result.push(line(fields[k],x[k].replace('T',' ').replace('+09:00','')));
      else result.push(line(fields[k],x[k]));
    }
    if(x.departments)for(const d of x.departments){
      const name=d.director?' <small>'+(lang==='ko'?'국장 ':'Director ')+esc(d.director)+'</small>':'';
      result.push(line(text(d.title)+name,d.body));
    }
    if(x.pledges)for(const p of x.pledges)result.push(line(text(p.title),p.body));
    if(isList()){
      for(const i of [{src:x.cover,alt:x.alt},...(x.images||[])]){
        if(!i.src||!urlFor(i.src))continue;
        result.push('<figure><img src="'+esc(urlFor(i.src))+'" alt="'+text(i.alt)+'"><figcaption>'+text(i.caption)+'</figcaption></figure>');
      }
      if(x.pdf&&urlFor(x.pdf))result.push(ref(urlFor(x.pdf),'첨부 PDF 확인')+'<small>원본 링크 '+(x.allowDownload?'표시':'숨김')+'</small>');
    }
    el('#sample').lang=lang;
    el('#sample').innerHTML=result.join('');
  }
  el('#langs').onclick=e=>{if(e.target.dataset.lang)show(e.target.dataset.lang)};
  show('ko');
}
function validData(d){
  return [...lists,'pledges'].every(k=>Array.isArray(d?.[k])&&d[k].every(x=>x&&typeof x==='object'))&&groups.home.concat('intro').every(k=>typeof d[k]?.ko==='string');
}
function updateLogin(){
  el('#connect span').textContent=session?'연결 끊기':'GitHub 연결';
  el('#connection').textContent=session?'@'+session.login+' 계정으로 연결했어요.':'게시 전까지 작성한 내용은 이 탭에만 남아요.';
  el('#connect').disabled=false;
}
let nextStep=null;
function login(after=null){
  nextStep=after;
  el('#login .error').textContent='';
  el('#token').value='';
  auth.showModal();
  el('#token').focus();
}
el('#login').onsubmit=async e=>{
  e.preventDefault();
  if(busy)return;
  const msg=el('#login .error');
  if(!/^github_pat_[A-Za-z0-9_]+$/.test(readField('token'))){
    msg.textContent='github_pat_로 시작하는 세분화된 개인 액세스 토큰을 입력해 주세요.';
    el('#token').value='';return;
  }
  busy=true;
  const lock=v=>auth.querySelectorAll('input,button').forEach(n=>n.disabled=v);
  msg.textContent='저장소 권한과 최신 내용을 확인하고 있어요.';
  lock(true);
  try{
    const attempt=window.UnyulGit.connect(readField('token'));
    el('#token').value='';
    const connected=await attempt;
    if(!validData(connected.data))throw new Error('홈페이지 데이터의 형식을 확인해 주세요.');
    session=connected;
  }catch(err){msg.textContent=err.message;return}
  finally{lock(false);busy=false}
  auth.close();updateLogin();
  if(nextStep){const fn=nextStep;nextStep=null;fn()}
  else if(!dirty&&!media?.pending()){data=session.data;navigate(kind);note('GitHub에서 최신 내용을 불러왔습니다.')}
};
el('#connect').onclick=()=>{
  if(!session){login();return}
  session=null;updateLogin();
  note('GitHub 연결을 끊었습니다. 작성 중인 내용은 이 탭에 남아 있습니다.');
};
el('#guide').onclick=()=>{
  openDialog('홈페이지에 게시하는 법',
    '<ol><li>메뉴를 선택하고 새 글을 작성하거나 기존 글을 수정하세요. 글과 첨부 파일은 새로고침하면 사라집니다.</li><li>미리보기에서 한글과 영어, 첨부 파일을 확인하세요. 게시 전에는 공개 범위와 학생회 내부 승인을 확인해 주세요.</li><li>GitHub 연결에서 학생회 저장소에 쓸 수 있는 토큰을 입력하세요. 처음 연결한다면 발급 안내를 펼쳐 보세요.</li><li>게시 버튼을 누르고 최종 확인하면 GitHub에 기록됩니다. 홈페이지에 반영되기까지 시간이 조금 걸릴 수 있어요.</li></ol><div class="bar"><button class="primary" data-close>확인</button></div>');
};
function oldPaths(post){
  return [post.cover,post.pdf,...(post.images||[]).map(x=>x.src)].filter(s=>typeof s==='string'&&/^media\/uploads\/[a-f0-9-]+\.(jpg|png|webp|pdf)$/.test(s));
}
// Merge only the current record into the latest document. The branch itself is guarded by expectedHeadOid.
function plan(deleting){
  const next=structuredClone(session.data);
  const {patch,files}=deleting?{patch:{},files:[]}:draft();
  const before=original();
  if(!isList()){
    if(Object.keys(patch).some(k=>!equal(before[k],next[k])))return null;
    Object.assign(next,patch);
  }else if(itemIndex<0)next[kind].unshift(patch);
  else{
    const matches=next[kind].map((x,i)=>equal(x,before)?i:-1).filter(i=>i!==-1);
    const index=equal(data[kind],next[kind])?itemIndex:matches.length===1?matches[0]:-1;
    if(index<0)return null;
    if(deleting)next[kind].splice(index,1);
    else next[kind][index]={...before,...patch};
  }
  const serialized=JSON.stringify(next);
  const remove=isList()?[...new Set(oldPaths(before))].filter(p=>!serialized.includes(p)):[];
  const verb=deleting?'내리기':itemIndex<0&&isList()?'등록':'수정';
  return {data:next,files,remove,message:step()+' '+verb,title:word(deleting?before.title:patch.title)||step()};
}
function begin(deleting){
  if(busy||(!deleting&&!ready()))return;
  if(!session){login(()=>begin(deleting));return}
  const changes=plan(deleting);
  if(!changes)return problem('편집 중인 항목이 GitHub에서 바뀌었습니다. 작성한 내용을 복사한 뒤 새로고침해 최신 버전을 확인하세요.');
  if(equal(session.data,changes.data))return problem('변경한 내용이 없습니다.');
  const label=deleting?'게시물 내리기':'홈페이지에 게시';
  const detail=deleting?'글을 내리면 홈페이지의 목록에서 사라집니다.':'이 내용과 첨부 파일은 누구나 열람하고 저장할 수 있어요. 이름과 파일 속 개인정보를 다시 확인해 주세요.';
  openDialog(label,
    '<h3>'+esc(changes.title)+'</h3><p>'+detail+'</p>'+
    '<p class="facts">'+esc(changes.message)+' · 첨부 추가 '+changes.files.length+'개 · 삭제 '+changes.remove.length+'개</p>'+
    '<small>cau-inmun/16의 gh-pages에 즉시 기록됩니다. 글이나 파일을 내려도 GitHub 변경 이력에는 남습니다.</small>'+
    '<label class="check"><input id="approval" type="checkbox"><span>'+(deleting?'게시물과 사용하지 않는 첨부 파일을 내리는 것을 확인했습니다.':'공개 동의와 담당 국장·학생회장 승인을 확인했습니다.')+'</span></label>'+
    '<p class="error" role="alert" id="result"></p><div class="bar"><button data-close class="secondary">취소</button><button disabled id="publish" class="'+(deleting?'danger':'primary')+'">'+label+'</button></div>');
  const submit=el('#publish'),approval=el('#approval');
  approval.onchange=()=>{submit.disabled=!approval.checked};
  submit.onclick=async()=>{
    if(busy||!approval.checked||!session)return;
    busy=true;
    const status=el('#result');
    const lock=v=>popup.querySelectorAll('button,input').forEach(n=>n.disabled=v);
    lock(true);
    let commit;
    try{
      commit=await session.publish({...changes,onProgress:t=>status.textContent=t});
    }catch(err){
      status.textContent=err.message;
      lock(false);approval.checked=false;submit.disabled=true;
      return;
    }finally{busy=false}
    popup.close();data=session.data;navigate(kind,'list');
    const dest=kind==='links'?'gallery':kind==='academic'?'events':kind;
    note('GitHub에 '+(deleting?'삭제를':'변경 사항을')+' 기록했어요. 홈페이지에 반영되기까지 잠시 걸릴 수 있어요. '+ref(commit.url,'저장 기록')+' · '+ref('../#'+dest,'홈페이지 확인'));
  };
}
for(const dialog of [auth,popup]){
  dialog.addEventListener('click',e=>{if(!busy&&e.target.closest('[data-close]'))dialog.close()});
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  dialog.addEventListener('close',()=>{if(dialog===auth)el('#token').value='';else if(!popup.open)panel.replaceChildren()});
}
window.addEventListener('beforeunload',e=>{if(dirty||busy||media?.pending()){e.preventDefault();e.returnValue=true}});
window.addEventListener('pagehide',()=>{
  session=null;nextStep=null;el('#token').value='';
  if(auth.open)auth.close();if(popup.open)popup.close();
  updateLogin();
});
async function start(){
  if(window.top!==window.self||(!window.isSecureContext&&!['localhost','127.0.0.1'].includes(location.hostname))){
    page.textContent='관리자 페이지를 안전한 새 창에서 열어 주세요.';return;
  }
  try{
    const response=await fetch('../content.json',{cache:'no-store'});
    if(!response.ok)throw new Error();
    data=await response.json();
    if(!validData(data)||!window.mountMedia||!window.UnyulGit)throw new Error();
    updateLogin();navigate(kind);
  }catch{
    page.innerHTML='<p role="alert">내용을 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도하세요.</p><button class="secondary" id="retry">다시 시도</button>';
    el('#retry').onclick=()=>location.reload();
  }
}
start();
})();
