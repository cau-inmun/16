(async () => {
'use strict';
const q = s => document.querySelector(s);
const main = q('#main'), dialog = q('#detail');
let lang = location.hash.startsWith('#en/') ? 'en' : 'ko', page = 'home', day = '', season, clearReader;
let now = Date.now();
const t = (ko,en) => lang === 'en' ? en : ko;
let data = window.UNYUL;
if (!data) {
  document.documentElement.lang=lang;
  main.innerHTML=`<p class="wrap inner" role="status">${t('학생회 소식을 불러오는 중입니다.','Loading council news…')}</p>`;
  try {
    const response=await fetch('content.json',{cache:'no-store'});
    if (!response.ok) throw new Error();
    data=await response.json();
    if (!['events','stories','awards','gallery','pledges'].every(k=>Array.isArray(data[k]) && data[k].every(x=>x && typeof x==='object')) ||
        !['motto','greeting','intro','deadlinesTitle','storiesText','awardsText','galleryText'].every(k=>typeof data[k]?.ko==='string')) throw new Error();
  } catch {
    main.innerHTML=`<div class="wrap inner"><h1 role="alert">${t('학생회 소식을 불러오지 못했습니다.','Unable to load council news.')}</h1>
      <button class="button" id="retry">${t('다시 시도','Try again')}</button></div>`;
    q('#retry').onclick=()=>location.reload();
    main.focus();
    return;
  }
}
const value = a => String((a && typeof a === 'object' ? a[lang] || a.ko || a.en : a) || '');
const escape = a => String(a ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt = a => escape(value(a));
const lines = a => txt(a).replace(/\r?\n/g,'<br>');
const normalize = a => value(a).normalize('NFC').toLowerCase().replace(/\s/g,'');
const safe = path => {
  if (typeof path !== 'string' || !path.trim()) return '';
  if (/^https:\/\/[^/]/i.test(path) || /^(media|assets)\/[^/]/.test(path)) return escape(path);
  return '';
};
const asset = name => 'assets/' + name;
const img = (name,cls='',alt='') => `<img class="${cls}" src="${asset(name+'.png')}" alt="${escape(alt)}" draggable="false">`;
const icon = (n,cls='illustration') => img('icon-'+n,cls);
const svg = (path,size=20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const arrow = svg('<path d="M3 12h17m-7-7 7 7-7 7"/>');
const external = svg('<path d="M5 19 18 6M7 6h11v11"/>',17);
const camera = svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.4"/><circle cx="17.6" cy="6.6" r=".4"/>');
const chat = svg('<path d="M21.5 10.8c0 4.4-4.3 7.8-9.5 7.8a12 12 0 0 1-2.5-.26L5 21l1.2-4.05C3.9 15.5 2.5 13.3 2.5 10.8 2.5 6.5 6.8 3 12 3s9.5 3.5 9.5 7.8Z"/><path d="M8 10.8h.05m3.93 0h.05m3.92 0H16" stroke-width="2.4"/>');
const envelope = svg('<rect x="2" y="4.5" width="20" height="15" rx="2.5"/><path d="m3 6 9 7 9-7"/>');
const globe = svg('<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-5.8 4-5.8 15 0 19M12 2.5c5.8 4 5.8 15 0 19"/>',17);
const closeIcon = svg('<path d="m5 5 14 14m0-14L5 19"/>',24);
const names = {
  home:['홈','Home'],events:['사업 일정','Schedule'],stories:['사업 스케치','Recaps'],
  awards:['공모전 수상작','Award winners'],gallery:['재학생 전시','Student gallery'],about:['학생회 소개','About us']
};
const sections = Object.keys(names).slice(1);
const label = p => t(...names[p]);
const title = () => t('중앙대학교 제16대 인문대학 학생회 운율','Unyul · 16th Student Council, College of Humanities, Chung-Ang University');
const hash = (p,language=lang) => '#' + (language==='en'?'en/':'') + p;
function insta(text) {
  let url;
  try { url=new URL(data.instagram); } catch { return ''; }
  if (url.protocol!=='https:' || !/^(www\.|m\.)?instagram\.com$/i.test(url.hostname) || url.username || url.password) return '';
  const handle=url.pathname.match(/^\/(?:_u\/)?@?([a-z0-9_.]{1,30})\/?$/i)?.[1];
  const caption=text || (handle ? '@'+handle : t('학생회 인스타그램','Council Instagram'));
  return openLink(url.href,camera+escape(caption),'contactLink');
}
function footerContacts(){
  const kakao = /^https:\/\/pf\.kakao\.com\/[a-z0-9_-]+\/?$/i.test(data.kakaoChannel)
    ? openLink(data.kakaoChannel,chat+t('카카오톡 채널','KakaoTalk Channel'),'contactLink') : '';
  const address=escape(data.email);
  const mail = /^[^\s@?#%]+@[^\s@?#%]+\.[^\s@?#%]+$/.test(data.email)
    ? `<a class="contactLink" href="mailto:${address}">${envelope}<span class="sr">${t('이메일 보내기','Send email to')} </span>${address}</a>` : '';
  return insta()+kakao+mail;
}
const openLink = (url,text,cls='button') => safe(url) ? `<a class="${cls}" href="${safe(url)}" target="_blank" rel="noopener noreferrer">${text}${external}<span class="sr">${t('새 창','New tab')}</span></a>` : '';
const dateKST = ms => new Date(ms+32400000).toISOString().slice(0,10);
function timeKST(s,end=false) {
  if (!s) return NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s+(end?'T23:59:59.999':'T00:00:00')+'+09:00');
  return Date.parse(s+(/(Z|[+-]\d\d:\d\d)$/i.test(s)?'':'+09:00'));
}
function fmt(s,withYear=false) {
  const d = timeKST(s);
  if(!Number.isFinite(d)) return '';
  const opt={month:lang==='ko'?'numeric':'short', day:'numeric',timeZone:'Asia/Seoul'};
  if(withYear) opt.year='numeric';
  if(s.includes('T')) Object.assign(opt,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  return new Date(d).toLocaleString(t('ko-KR','en-US'),opt);
}
const deadline = item => timeKST(item.deadline,true);
const state = item => {
  const end = deadline(item) || timeKST(item.date,true);
  if (now>end) return 'closed';
  if (now<timeKST(item.start)) return 'soon';
  return item.deadline||item.start ? 'active':'notice';
};
const stateLabel = s => ({active:t('진행 중','Ongoing'),soon:t('예정','Upcoming'),notice:t('공지','Notice'),closed:t('종료','Closed'),all:t('전체','All')})[s];
const events = () => data.events.slice().sort((a,b)=>(state(a)==='closed')-(state(b)==='closed') || (deadline(a)||timeKST(a.date)||Infinity)-(deadline(b)||timeKST(b.date)||Infinity));
function chrome() {
  document.documentElement.lang=lang;
  document.title=(page==='home'?'':label(page)+' | ')+title();
  q('.skip').textContent=t('본문 바로가기','Skip to content');
  q('#header').innerHTML=`<div class="wrap top">
    <a class="brand" href="${hash('home')}" aria-label="${title()} · ${label('home')}">
      ${img('logo-diary')}<span>${t('중앙대학교','Chung-Ang University')}<b>${t('제16대 인문대학 학생회','16th Humanities Council')}</b></span>
    </a>
    <nav id="menu" aria-label="${t('주 메뉴','Main menu')}">${sections.map(s=>`<a href="${hash(s)}"${s===page?' aria-current="page"':''}>${label(s)}</a>`).join('')}</nav>
    <div class="tools">
      <a id="language" href="${hash(page,t('en','ko'))}" hreflang="${t('en','ko')}" aria-label="${t('View in English','한국어로 보기')}">${globe}${t('EN','한국어')}</a>
      <button id="toggle" aria-controls="menu" aria-expanded="false" aria-label="${t('메뉴','Menu')}">${svg('<path d="M3 6h18M3 12h18M3 18h18"/>',25)}</button>
    </div>
  </div>`;
  q('#footer').innerHTML=`<div class="wrap foot"><a href="${hash('home')}" aria-label="${label('home')}">${img('logo-diary')}</a>
    <p>${t('중앙대학교 제16대 인문대학 학생회 운율','Unyul · 16th Student Council<br>College of Humanities, Chung-Ang University')}</p>
    <div class="footLinks">${footerContacts()}<a class="adminLink" href="./admin/">${t('관리자','Admin')}</a></div>
  </div>`;
}
function toggleMenu(open) {
  const b=q('#toggle');
  b.setAttribute('aria-expanded',String(open));
  q('#menu').classList.toggle('open',open);
  b.innerHTML=open?closeIcon:svg('<path d="M3 6h18M3 12h18M3 18h18"/>',25);
}
const seasons=['spring','summer','autumn','winter'];
const seasonsText=[['봄','Spring'],['여름','Summer'],['가을','Autumn'],['겨울','Winter']];
const drawings=[
 '<g fill="#f7b9cd" stroke="#753f59" stroke-width="1.2"><path d="M12 6C6-1 2 8 7 10c-9 0-4 10 1 6-2 9 10 7 7 0 6 5 12-5 2-6 7-3 0-11-5-4Z"/><circle cx="12" cy="12" r="2.5" fill="#ffdf8a"/></g>',
 '<g stroke="#996028"><circle cx="12" cy="12" r="5.6" fill="#ffda6a"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6M18.4 18.4 20 20M4 20l1.6-1.6M18.4 5.6 20 4"/></g>',
 '<g stroke="#925234" stroke-width="1.4"><path fill="#eea661" d="M4 19C-1 5 14 7 19 2c3 10-2 21-15 17Z"/><path d="M2 22 15 9M9 15v-4m0 4h5"/></g>',
 '<path stroke="#397197" d="M12 1v22M8.7 3.2 12 6.5l3.3-3.3M8.7 20.8l3.3-3.3 3.3 3.3M2.5 6.5l19 11M2.5 17.5l19-11M3 10l4-1-1-4M21 14l-4 1 1 4M3 14l4 1-1 4M21 10l-4-1 1-4"/>'
];
function cover(){
  return `<section class="diary" aria-labelledby="motto">
    <div class="rings" aria-hidden="true">${'<i></i>'.repeat(16)}</div>
    <div class="dateline">
      <h1 id="motto">${lines(data.motto).replace(/(운율|each day\.)$/, '<em>$1</em>')}</h1>
      <div class="seasons" role="group" aria-label="${t('계절 그림 선택','Choose an illustration')}">
        ${seasons.map((s,i)=>`<button data-season="${i}" aria-label="${t(...seasonsText[i])}">${svg(drawings[i],22)}</button>`).join('')}
      </div>
    </div>
    <div class="landscape">
      <img class="scene" alt="" src="${asset(seasons[season]+'.webp')}" fetchpriority="high">
    </div>
  </section>`;
}
function setSeason(index) {
  season=index;
  const name=seasons[index];
  q('.landscape').dataset.season=name;
  q('.scene').src=asset(name+'.webp');
  document.querySelectorAll('.seasons button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
}
function empty(n,head,sub='') {
  return `<div class="empty">${img('emoji-'+n)}<div><strong>${head}</strong>${sub?`<p>${sub}</p>`:''}</div></div>`;
}
function eventRow(e,home=false) {
  const s=state(e);
  const due=deadline(e), time=fmt(e.deadline||e.date);
  const days=due?Math.round((Date.parse(dateKST(due))-Date.parse(day))/86400000):null;
  const info=home ? (days===0?t('오늘 마감','Due today'):'D−'+days) : stateLabel(s);
  return `<li><button class="row" data-index="${data.events.indexOf(e)}" data-kind="events">
    <b class="tag">${info}</b><span>${txt(e.title)}</span>
    <small>${time} ${e.deadline?t('마감','deadline'):''}</small>${arrow}</button></li>`;
}
function home() {
  const soon=events().filter(e=>deadline(e)>=now).slice(0,3);
  main.innerHTML=`<div class="wrap home">${cover()}
  <div class="spread">
    <section class="deadlines"><div class="heading">
      <h2>${icon(20)}${txt(data.deadlinesTitle)}</h2>
      <a class="more" href="${hash('events')}">${t('전체 일정','Schedule')} ${arrow}</a></div>
      <div class="lined">${soon.length?`<ul>${soon.map(e=>eventRow(e,true)).join('')}</ul>`:empty(35,t('지금은 마감이 가까운 사업이 없습니다.','No upcoming deadlines.'),t('새 일정은 이곳에서 안내해 드립니다.','New dates will appear here.'))}</div>
    </section>
    <a class="postcard" href="${hash('about')}">
      <span><b>${lines(data.greeting)}</b>
      <span class="more">${t('조직도와 공약 보기','Council & pledges')} ${arrow}</span></span>
      ${img('humanities','puang')}
    </a>
  </div>
  <nav class="shortcuts" aria-label="${t('기록과 작품','Stories and works')}">
  ${[['stories',27],['awards',15],['gallery',72]].map(([k,i])=>`<a href="${hash(k)}">${icon(i)}<span><b>${label(k)}</b><small>${lines(data[k+'Text'])}</small></span>${arrow}</a>`).join('')}
  </nav></div>`;
  setSeason(season);
}
function head(n,h,desc='') {
  return `<div class="pageTitle"><div><a class="back" href="${hash('home')}">${arrow}${t('첫 화면','Home')}</a>
  <h1>${icon(n)}${h}</h1></div>${desc?`<p>${desc}</p>`:''}</div>`;
}
function schedule() {
  main.innerHTML=`<div class="wrap inner">${head(20,t('사업 일정과 공지','Schedule and notices'),t('신청 마감일과 행사일을 달력에서 확인할 수 있습니다.','Select a date to see deadlines and events.'))}
  <div class="columns"><section id="listing">
   <div class="filters" role="group" aria-label="${t('진행 상태','Status')}">${['all','active','soon','notice','closed'].map(s=>`<button data-status="${s}">${stateLabel(s)}</button>`).join('')}</div>
   <div id="events" aria-live="polite"></div>
  </section><aside id="dates"></aside></div></div>`;
  let selected='', status='all';
  const dates = e=>[...new Set([e.deadline,e.date].map(s=>timeKST(s)).filter(Number.isFinite).map(dateKST))];
  const update=()=>{
    document.querySelectorAll('[data-status]').forEach(b=>b.setAttribute('aria-pressed',String(status===b.dataset.status)));
    const items=events().filter(e=>(status==='all'||state(e)===status)&&(!selected||dates(e).includes(selected)));
    q('#events').innerHTML=(selected?`<h2 class="selected">${fmt(selected,true)}</h2>`:'')+(items.length?`<ul>${items.map(e=>eventRow(e)).join('')}</ul>`:empty(15,selected?t('이날은 등록된 일정이 없습니다.','No events on this date.'):t('등록된 일정이나 공지가 없습니다.','No events or notices to show.'),insta(t('학생회 인스타그램','Council Instagram'))));
  };
  q('.filters').onclick=ev=>{
    const b=ev.target.closest('button');
    if(b) {status=b.dataset.status; update();}
  };
  window.mountCalendar(q('#dates'),{lang,today:day,selected,events:data.events.flatMap(e=>dates(e).map(date=>({date,label:value(e.title)}))),onSelect(date){selected=date; update();}});
  update();
}


function card(x,kind){
  const meta = kind==='stories'?fmt(x.date,true):[txt(x.year),txt(x.genre),txt(x.prize)].filter(Boolean).join(' · ');
  return `<li><button class="work" data-kind="${kind}" data-index="${data[kind].indexOf(x)}">
    ${safe(x.cover)?`<img src="${safe(x.cover)}" loading="lazy" alt="${txt(x.alt)}">`:''}
    <span><small>${meta}</small><b>${txt(x.title)}</b>${txt(x.author)}</span>${arrow}</button></li>`;
}
function stories(){
  const list = data.stories.slice().sort((a,b)=>timeKST(b.date)-timeKST(a.date));
  main.innerHTML=`<div class="wrap inner">${head(27,label(page),t('마친 사업의 모습을 사진과 글로 기록합니다.','A record of past events in words and photos.'))}
  ${list.length?`<ul>${list.map(x=>card(x,page)).join('')}</ul>`:empty(29,t('아직 등록된 사업 스케치가 없습니다.','No recaps have been posted.'),`<a class="more" href="${hash('events')}">${t('사업 일정 보기','View schedule')} ${arrow}</a>`)}</div>`;
}
function library(){
  const gallery=page==='gallery';
  const list=data[page].slice().sort((a,b)=>Number(b.year||0)-Number(a.year||0));
  const fields=gallery?[]:[['year',t('연도','Year')],['genre',t('장르','Genre')],['prize',t('상','Prize')]];
  const desc=gallery?t('재학생이 보내 주신 작품을 홍보편집국에서 확인한 뒤 소개합니다.','Student submissions are reviewed by the editorial team before publication.'):t('역대 공모전과 대회에서 수상한 작품을 소개합니다.','Explore award-winning works from past competitions.');
  main.innerHTML=`<div class="wrap inner">
    ${head(gallery?72:15,label(page),desc)}
    <form class="catalog ${gallery?'gallery':''}" role="search">
    <label class="search">${icon(13)}<input type="search" id="term" aria-label="${t('작품 제목 또는 작가 이름','Title or author')}" placeholder="${t('작품 제목 또는 작가 이름','Title or author')}" maxlength="120"></label>
    ${fields.map(([key,name])=>`<select id="${key}" aria-label="${name}"><option value="">${name} ${t('전체','· All')}</option>
       ${[...new Set(list.map(x=>value(x[key])).filter(Boolean))].map(v=>`<option>${escape(v)}</option>`).join('')}</select>`).join('')}
    <button type="reset">${t('초기화','Reset')}</button></form>
    <div role="status" id="total"></div><div id="works"></div>
    ${gallery&&safe(data.exhibitionForm)?`<div class="submit">${openLink(data.exhibitionForm,t('재학생 전시 신청','Submit your work'))}</div>`:''}
    </div>`;
  function filter(){
    const term=normalize(q('#term').value);
    const hits=list.filter(x=>fields.every(([k])=>!q('#'+k).value||q('#'+k).value===value(x[k])) &&
     [x.title,x.author].some(k=>[value(k),k?.ko,k?.en].some(s=>normalize(s).includes(term))));
    q('#total').textContent=list.length?t('총 '+hits.length+'편',hits.length+(hits.length===1?' work':' works')):'';
    q('#works').innerHTML=hits.length?`<ul>${hits.map(x=>card(x,page)).join('')}</ul>`:
      list.length?empty(5,t('검색 결과가 없습니다.','No matches.'),t('검색어나 선택한 조건을 바꿔 보세요.','Try a different search or filter.')):
      gallery?empty(40,t('아직 전시 중인 작품이 없습니다.','There are no works on display yet.'),t('작품을 보내 주신 학우가 공개에 동의한 내용만 소개합니다.','We only feature material approved for display by its creator.')):
      empty(12,t('아직 등록된 수상작이 없습니다.','No award winners have been posted.'),t('공개 동의를 받은 작품부터 차례로 소개합니다.','We will publish works as we receive permission.'));
  }
  const form=q('.catalog');
  form.onsubmit=ev=>{ev.preventDefault();filter();};
  form.oninput=filter;
  form.onreset=()=>setTimeout(filter,0);
  filter();
}
function organization(){
  if(!Array.isArray(data.departments) || !data.departments.length)return '';
  const branches=data.departments.map(d=>{
    const director=value(d.director).trim();
    return `<li class="bureau">
      ${Number.isInteger(d.icon)?icon(d.icon):''}
      <div><h5><span>${txt(d.title)}</span></h5>
      ${director?`<p class="director">${t('국장','Director')} ${escape(director)}</p>`:''}
      <p>${lines(d.body)}</p></div>
    </li>`;
  }).join('');
  return `<section class="organization" aria-labelledby="org-heading">
    <h2 class="aboutTitle" id="org-heading">${t('조직도와 국별 소개','Council structure and departments')}</h2>
    <div class="orgTree">
      <h3 class="orgBoard">${t('회장단','Council leadership')} <span>${t('회장 · 부회장','President · Vice President')}</span></h3>
      <h4 class="orgChair">${t('집행위원장','Executive Committee Chair')}</h4>
      <ul class="orgBranches" role="list" aria-label="${t('집행국','Departments')}">${branches}</ul>
    </div>
  </section>`;
}
function about(){
  main.innerHTML=`<div class="wrap inner about">${head(7,label(page))}
  <div class="aboutHero">
    ${img('humanities','portrait')}
    <div><h2>${lines(data.motto)}</h2>
    <p>${lines(data.intro)}</p>
    ${insta()}</div>
    ${img('seal','seal',t('중앙대학교 인문대학 문양','College of Humanities emblem'))}
  </div>
  ${organization()}
  <h2 class="aboutTitle">${t('운율의 공약','Our pledges')}</h2>
  <ol class="pledges">${data.pledges.map((p,i)=>`<li>${icon([7,36,3,4][i]||7)}<div><h3>${txt(p.title)}</h3><p>${lines(p.body)}</p></div></li>`).join('')}</ol>
  </div>`;
}
function detail(kind,id){
  const x=data[kind][id], event=kind==='events', work=kind==='awards'||kind==='gallery';
  const pair=(name,val)=>val?`<dt>${name}</dt><dd>${val}</dd>`:'';
  const meta=event?pair(t('대상','Eligibility'),txt(x.eligibility))+pair(t('신청 시작','Opens'),fmt(x.start,true))+pair(t('신청 마감','Deadline'),fmt(x.deadline,true))+pair(t('행사일','Event'),fmt(x.date,true))+pair(t('장소','Venue'),txt(x.place))+pair(t('문의','Contact'),txt(x.contact)):
    work?pair(t('작가','Artist'),txt(x.author))+pair(t('작가 소개','About the artist'),txt(x.bio))+pair(t('연도','Year'),txt(x.year))+pair(t('대회','Competition'),txt(x.contest))+pair(t('장르','Genre'),txt(x.genre))+pair(t('상','Prize'),txt(x.prize)):
      pair(t('행사일','Event'),fmt(x.date,true));
  const imageList=Array.isArray(x.images)?x.images.filter(i=>safe(i?.src)):[];
  if(safe(x.cover) && !imageList.some(i=>i.src===x.cover)) imageList.unshift({src:x.cover,alt:x.alt});
  const caption=safe(value(x.captions));
  dialog.innerHTML=`<div class="modalHead"><strong>${label(kind)}</strong><button data-close aria-label="${t('닫기','Close')}" autofocus>${closeIcon}</button></div>
  <article>
    <h2 id="detail-title">${txt(x.title)}</h2>${meta?`<dl>${meta}</dl>`:''}
    ${x.body?`<p class="body">${txt(x.body)}</p>`:''}
    ${event&&state(x)==='active'?openLink(x.form,t('신청서 열기','Open application form')):''}
    ${openLink(x.link,t('관련 자료 보기','Related materials'),'more')}
    ${imageList.map(i=>safe(i.src)?`<figure><img src="${safe(i.src)}" alt="${txt(i.alt)}"><figcaption>${txt(i.caption)}</figcaption></figure>`:'').join('')}
    ${x.video&&safe(x.video)&&caption?`<video controls preload="metadata" playsinline src="${safe(x.video)}"><track kind="captions" src="${caption}" srclang="${lang}" default></video>`:''}
    ${x.transcript?`<details><summary>${t('영상 대본','Transcript')}</summary><p class="body">${txt(x.transcript)}</p></details>`:''}
    <div id="pdf"></div>
  </article>`;
  dialog.showModal();
  dialog.scrollTop=0;
  if (safe(x.pdf)) clearReader=window.mountReader(q('#pdf'),{src:x.pdf,title:value(x.title),lang,allowDownload:x.allowDownload===true});
}
dialog.onclose=()=>{clearReader?.();clearReader=null;dialog.replaceChildren();};
dialog.onclick=ev=>{if(ev.target.closest('[data-close]')) dialog.close();};
document.addEventListener('click',ev=>{
  // Handle the toggle before replacing its icon, so this click cannot dismiss the menu.
  const toggle=ev.target.closest('#toggle');
  if(toggle){
    const open=toggle.getAttribute('aria-expanded')!=='true';
    toggleMenu(open);
    if(open && ev.detail===0) q('#menu a').focus();
    return;
  }
  if(q('#menu').classList.contains('open')) toggleMenu(false);
  const a=ev.target.closest('a');
  if (a?.classList.contains('skip')) {ev.preventDefault();main.focus();return;}
  if (a?.getAttribute('href')?.startsWith('#') && a.hash===location.hash && !ev.ctrlKey && !ev.metaKey){ev.preventDefault();window.scrollTo(0,0);main.focus({preventScroll:true});}
  const btn=ev.target.closest('button');
  if(!btn) return;
  if(btn.dataset.season!==undefined) setSeason(Number(btn.dataset.season));
  if(btn.dataset.kind) detail(btn.dataset.kind,Number(btn.dataset.index));
});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'&&q('#menu').classList.contains('open')){toggleMenu(false);q('#toggle').focus();}
});
function render(move=true){
  if(dialog.open) dialog.close();
  const route=location.hash.slice(1);
  lang=route.startsWith('en/')?'en':'ko';
  page=route.replace(/^en\//,'');
  if(!sections.includes(page)) page='home';
  now=Date.now();
  day=dateKST(now);
  season??=Math.floor((Number(day.slice(5,7))+9)%12/3);
  chrome();
  ({home,events:schedule,stories,awards:library,gallery:library,about})[page]();
  if(move){window.scrollTo(0,0);main.focus({preventScroll:true});}
}
window.addEventListener('hashchange',()=>render());
render(false);
function refresh(){
  const time=Date.now();
  if(dialog.open)return;
  if(day!==dateKST(time)){season=undefined;render(false);}
  else if(['events','home'].includes(page)&&data.events.some(e=>[deadline(e),timeKST(e.start),timeKST(e.date,true)].some(d=>d>=now&&d<time)))render(false);
}
setInterval(refresh,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})();

