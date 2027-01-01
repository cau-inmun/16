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
const art = name => asset('diary/'+name+'.svg?v=2');
const icon = (name,cls='illustration') => `<img class="${cls}" src="${art(name)}" alt="" draggable="false">`;
// Keep the existing department IDs in student council content.
const departmentArt = {42:'community',18:'culture',16:'welfare',36:'books',27:'camera',70:'finance'};
const svg = (path,size=20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const arrow = svg('<path d="M2.5 12.4Q10 11.5 21 12m-7.6-7q4.8 4.7 7.6 7-4 2.7-7.1 7"/>');
const external = svg('<path d="M4.3 19.7Q10 12 19 5M8.4 5.2Q15 4.6 19 5l.2 10.2"/>',17);
const camera = svg('<path d="M8 3Q3 2.6 3 8l.2 8Q3 21 8 21l8-.1q5 0 5-5L20.8 8q0-5-5-5Z"/><path d="M16.1 12.1c0-5.8-8.6-5.4-8.3.1.2 5.5 8.5 5.4 8.3-.1Z"/><path d="M17.2 6.8h.1" stroke-width="2.5"/>');
const chat = svg('<path d="M5.6 16.5C-1 12 3 2.4 12.5 3c11.6.4 12.2 15.7-2.2 15.1L4.7 21Z"/><path d="M8 10.7h.1m3.9.3h.1m3.8-.3h.1" stroke-width="2.6"/>');
const envelope = svg('<path d="M4.3 5Q14 4 20 4.7q2 .2 1.7 2.5l.2 10.2q0 2.4-2.7 2L5 19.7q-3 .2-2.8-3L2 7.6Q2 5 4.3 5ZM3 6l8.1 7q1 1 2.1 0l7.9-7M3 18l5.4-5.6M21 18l-5.6-5.7"/>');
const globe = svg('<path d="M12 2.4C-.5 2-1.3 21 12 21.6c12.8.2 12.6-19.5 0-19.2ZM2.7 11.9q10 .7 18.8-.2M12 2.4C6.4 6.7 6.7 17 12 21.6c5.5-4.7 5.5-15.4 0-19.2Z"/>',17);
const closeIcon = svg('<path d="M5 4.9Q11 12 19.2 19M19 5.3Q10.5 12.1 5 19.1"/>',24);
const menuIcon = svg('<path d="M3 6.3Q11 5.6 21 6M3 12.1l17.7-.2M3.2 18q8.6.5 17.7-.2"/>',25);
const names = {
  home:['홈','Home'],events:['사업·학사 일정','Schedule'],stories:['사업 스케치','Recaps'],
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
  const address=String(data.email ?? '').trim();
  if (!/^[^\s@?#%,;:<>]+@[^\s@?#%,;:<>]+\.[^\s@?#%,;:<>]+$/.test(address)) return insta()+kakao;
  const recipient=escape(address);
  const compose='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(address);
  const gmail=openLink(compose,`${envelope}<span class="sr">${t('Gmail에서 메일 쓰기','Compose in Gmail to')} </span>${recipient}`,'contactLink');
  const app=`<a class="contactLink" href="mailto:${recipient}">${t('메일 앱','Mail app')}<span class="sr">${t('으로 메일 쓰기',' compose to')} ${recipient}</span></a>`;
  return insta()+kakao+gmail+app;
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
// An event can take place on several days. Neighbouring days with the same start time are shown as one run.
function eventDays(item) {
  const runs=[];
  const listed=Array.isArray(item.dates)&&item.dates.length?item.dates:[item.date];
  listed.filter(s=>typeof s==='string'&&Number.isFinite(timeKST(s))).sort((a,b)=>timeKST(a)-timeKST(b)).forEach(s=>{
    const date=dateKST(timeKST(s)), time=s.includes('T')?new Date(timeKST(s)+32400000).toISOString().slice(11,16):'', end=timeKST(s,true), last=runs.at(-1);
    if(last && date<=last.to) return;
    if(last && last.time===time && Date.parse(date)-Date.parse(last.to)===86400000) Object.assign(last,{to:date,end,days:last.days+1});
    else runs.push({from:date,to:date,time,end,days:1});
  });
  return runs;
}
const nextRun = item => {const runs=eventDays(item);return runs.find(d=>d.end>=now)||runs.at(-1);};
function runText(run,withYear=false) {
  const year=run.from.slice(0,4);
  const one=(s,full)=>{
    const d=new Date(s), week=d.toLocaleDateString(t('ko-KR','en-US'),{weekday:'short',timeZone:'UTC'});
    return d.toLocaleDateString(t('ko-KR','en-US'),{month:lang==='ko'?'numeric':'short',day:'numeric',timeZone:'UTC',...(full?{year:'numeric'}:{})})+t('(',' (')+week+')';
  };
  return one(run.from,withYear)+(run.to>run.from?' ~ '+one(run.to,run.to.slice(0,4)!==year):'')+(run.time?' '+run.time:'');
}
const state = item => {
  const end = deadline(item) || eventDays(item).at(-1)?.end;
  if (now>end) return 'closed';
  if (now<timeKST(item.start)) return 'soon';
  return item.deadline||item.start ? 'active':'notice';
};
const stateLabel = s => ({active:t('진행 중','Ongoing'),soon:t('예정','Upcoming'),notice:t('공지','Notice'),closed:t('종료','Closed'),all:t('전체','All')})[s];
// Academic dates and holidays carry no time of day, so compare them as plain Seoul dates.
const civil = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s ? s : '';
const kindLabel = k => ({council:t('사업','Council'),academic:t('학사','Academic'),holiday:t('공휴일','Holiday')})[k];
const span = (from,to) => (Date.parse(to)-Date.parse(from))/86400000+1;
// Periods longer than a month would cover the calendar, so it marks only their first and last day.
const isLong = p => span(p.from,p.to)>31;
function periods() {
  const list=[];
  const date=s=>{const ms=timeKST(s);return Number.isFinite(ms)?dateKST(ms):'';};
  data.events.forEach((e,index)=>{
    const start=date(e.start), due=date(e.deadline), title=value(e.title);
    const add=(from,to,what)=>list.push({kind:'council',index,title,what,from,to});
    if(due) start&&start<due ? add(start,due,t('신청','applications')) : add(due,due,t('신청 마감','deadline'));
    else if(start) add(start,start,t('신청 시작','applications open'));
    eventDays(e).forEach(d=>add(d.from,d.to,''));
  });
  (Array.isArray(data.academic)?data.academic:[]).forEach(a=>{
    const from=civil(a?.from), to=civil(a?.to);
    if(from) list.push({kind:a.type==='holiday'?'holiday':'academic',title:value(a.title),what:'',from,to:to>from?to:from});
  });
  return list;
}
const planTitle = p => p.title+(p.what?' · '+p.what:'');
function calendarEntries(list) {
  return list.flatMap(p=>{
    const label=planTitle(p);
    // Narrow bars cut off the end of a long name, so drop the school year there and lead with the marker.
    const name=p.title.replace(/^\d{4}(학년도|년) /,'');
    const short=mark=>(mark?'['+mark+'] ':'')+name;
    if(!isLong(p)) return [{kind:p.kind,from:p.from,to:p.to,label,short:short(p.what)}];
    const ends=/신청|접수|제출|application/i.test(label)?'마감':'종료';
    const point=(at,ko,en)=>({kind:p.kind,from:at,to:at,label:label+' '+t(ko,en),short:short((p.what?p.what+' ':'')+t(ko,en))});
    return [point(p.from,'시작','starts'),point(p.to,ends,'ends')];
  });
}
const events = () => data.events.slice().sort((a,b)=>(state(a)==='closed')-(state(b)==='closed') || (deadline(a)||nextRun(a)?.end||Infinity)-(deadline(b)||nextRun(b)?.end||Infinity));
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
      <button id="toggle" aria-controls="menu" aria-expanded="false" aria-label="${t('메뉴','Menu')}">${menuIcon}</button>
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
  b.innerHTML=open?closeIcon:menuIcon;
}
const seasons=['spring','summer','autumn','winter'];
const seasonsText=[['봄','Spring'],['여름','Summer'],['가을','Autumn'],['겨울','Winter']];
const drawings=[
 '<g stroke="#536d89" stroke-width="1.4"><path fill="#ffc9d8" d="M8 9C5 2 15-1 16 7c6-4 9 5 2 7 5 6-4 10-7 4-4 6-12-1-5-5-7-2-2-10 2-4Z"/><circle cx="12" cy="12" r="2.7" fill="#ffe29e"/></g>',
 '<g stroke="#aa7041" stroke-width="1.6"><path d="M11 1.6l.3 2.4m7.6.2L17 6.3m5 4.3-2 .4m.2 7.5-2.3-1.7M13 22l-.2-2.3M5 20l1.7-2.4M1.6 13l2.7-.2M3.8 5l2 1.5"/><path d="M11.7 6.1c8.1-.6 8.3 11.3.8 11.8C4.2 18.4 4 6.7 11.7 6.1Z" fill="#ffe29e"/><path d="M8.7 11q.5-1.6 2.2-2" stroke="#fffaec"/></g>',
 '<g stroke="#995f48" stroke-width="1.5"><path d="M5 17 2 12l5 .7L5 5l5.5 3L15 1l1.2 8 5.7-2.2-4.3 7.4 3.6 1.2Q16 21 7 18Z" fill="#ffbd95"/><path d="M3 22Q9 17 13 10m-4 6-.5-4m.8 4 5-1"/></g>',
 '<g stroke="#536d89" stroke-width="1.4"><path d="M4 15Q4 6 13 6q6 0 7 9" fill="#c4e3f5"/><circle fill="#fffaec" cx="12.7" cy="4.5" r="2.7"/><path d="M9 14q-.1-3 1.2-5m4.9 5-.5-4"/><path d="M4 15q8-.9 16-.1 2 0 1.3 4.5-.3 1.6-2.6 1.2Q11 20 4 21q-3 .2-1.6-5Z" fill="#fffaec"/></g>'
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
      <img class="scene" alt="" src="${art(seasons[season])}" fetchpriority="high">
    </div>
  </section>`;
}
function setSeason(index) {
  season=index;
  const name=seasons[index];
  q('.landscape').dataset.season=name;
  q('.scene').src=art(name);
  document.querySelectorAll('.seasons button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
}
function empty(n,head,sub='') {
  return `<div class="empty">${icon('empty-'+n,'')}<div><strong>${head}</strong>${sub?`<p>${sub}</p>`:''}</div></div>`;
}
function eventRow(e,home=false) {
  const s=state(e);
  const due=deadline(e), runs=eventDays(e), run=nextRun(e);
  const more=run?runs.reduce((n,d)=>n+d.days,0)-run.days:0;
  const time=e.deadline?fmt(e.deadline):run?runText(run)+(more?t(' 외 '+more+'일',' +'+more+(more===1?' day':' days')):''):'';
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
      <h2>${icon('calendar')}${txt(data.deadlinesTitle)}</h2>
      <a class="more" href="${hash('events')}">${t('전체 일정','Schedule')} ${arrow}</a></div>
      <div class="lined">${soon.length?`<ul>${soon.map(e=>eventRow(e,true)).join('')}</ul>`:empty('deadlines',t('지금은 마감이 가까운 사업이 없습니다.','No upcoming deadlines.'),t('새 일정은 이곳에서 안내해 드립니다.','New dates will appear here.'))}</div>
    </section>
    <a class="postcard" href="${hash('about')}">
      <span><b>${lines(data.greeting)}</b>
      <span class="more">${t('조직도와 공약 보기','Council & pledges')} ${arrow}</span></span>
      ${img('humanities','puang')}
    </a>
  </div>
  <nav class="shortcuts" aria-label="${t('기록과 작품','Stories and works')}">
  ${[['stories','camera'],['awards','medal'],['gallery','palette']].map(([k,i])=>`<a href="${hash(k)}">${icon(i)}<span><b>${label(k)}</b><small>${lines(data[k+'Text'])}</small></span>${arrow}</a>`).join('')}
  </nav></div>`;
  setSeason(season);
}
function head(n,h,desc='') {
  return `<div class="pageTitle"><div><a class="back" href="${hash('home')}">${arrow}${t('첫 화면','Home')}</a>
  <h1>${icon(n)}${h}</h1></div>${desc?`<p>${desc}</p>`:''}</div>`;
}
function planRow(p,year) {
  const full=p.from.slice(0,4)!==year||p.to.slice(0,4)!==year;
  const when=fmt(p.from,full)+(p.to>p.from?' ~ '+fmt(p.to,full):'');
  const inner=`<small>${escape(when)}</small><b class="kind ${p.kind}">${kindLabel(p.kind)}</b><span>${escape(planTitle(p))}</span>`;
  return p.kind==='council'?`<li><button class="plan" data-kind="events" data-index="${p.index}">${inner}${arrow}</button></li>`:`<li class="plan">${inner}</li>`;
}
function schedule() {
  main.innerHTML=`<div class="wrap inner">${head('calendar',label('events'),t('학생회 사업과 학사일정, 공휴일을 한 달력에서 확인할 수 있습니다.','Council events, academic dates and holidays in one calendar.'))}
  <div id="dates"></div>
  <div class="columns agenda"><section aria-labelledby="planTitle">
   <div class="heading"><h2 id="planTitle"></h2></div>
   <div id="plans"></div>
  </section><section id="listing" aria-labelledby="listTitle">
   <div class="heading"><h2 id="listTitle">${t('사업과 공지','Council events and notices')}</h2></div>
   <div class="filters" role="group" aria-label="${t('진행 상태','Status')}">${['all','active','soon','notice','closed'].map(s=>`<button data-status="${s}">${stateLabel(s)}</button>`).join('')}</div>
   <div id="events" aria-live="polite"></div>
  </section></div></div>`;
  let status='all';
  const update=()=>{
    document.querySelectorAll('[data-status]').forEach(b=>b.setAttribute('aria-pressed',String(status===b.dataset.status)));
    const items=events().filter(e=>status==='all'||state(e)===status);
    q('#events').innerHTML=items.length?`<ul>${items.map(e=>eventRow(e)).join('')}</ul>`:empty('events',t('등록된 사업이나 공지가 없습니다.','No events or notices to show.'),insta(t('학생회 인스타그램','Council Instagram')));
  };
  q('.filters').onclick=ev=>{
    const b=ev.target.closest('button');
    if(b) {status=b.dataset.status; update();}
  };
  const all=periods();
  const order=['council','holiday','academic'];
  function agenda({month,day:chosen}) {
    const first=chosen||month+'-01';
    const last=chosen||new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
    const within=d=>first<=d&&d<=last;
    const hits=all.filter(p=>p.from<=last&&p.to>=first);
    const ongoing=hits.filter(p=>isLong(p)&&!within(p.from)&&!within(p.to));
    // A long period that only ends in this range belongs next to its last day, not at the top.
    const at=p=>within(p.from)?p.from:isLong(p)?p.to:first;
    const rows=hits.filter(p=>!ongoing.includes(p)).sort((a,b)=>at(a).localeCompare(at(b))||order.indexOf(a.kind)-order.indexOf(b.kind)||a.to.localeCompare(b.to));
    const list=ps=>`<ul>${ps.map(p=>planRow(p,month.slice(0,4))).join('')}</ul>`;
    const name=new Intl.DateTimeFormat(t('ko-KR','en-US'),chosen?{month:'long',day:'numeric',weekday:'short',timeZone:'UTC'}:{month:'long',timeZone:'UTC'}).format(new Date(first));
    q('#planTitle').textContent=t(name+' 일정','Schedule for '+name);
    q('#plans').innerHTML=(rows.length?list(rows):`<p class="none">${chosen?t('이날은 등록된 일정이 없습니다.','No events on this date.'):t('이달은 등록된 일정이 없습니다.','No events this month.')}</p>`)+
      (ongoing.length?`<h3>${t('계속 이어지는 일정','Also in progress')}</h3>${list(ongoing)}`:'');
  }
  window.mountCalendar(q('#dates'),{lang,today:day,entries:calendarEntries(all),onChange:agenda});
  // The list can sit below the fold on wide screens. Bring it into view without hiding the chosen day.
  q('#dates').addEventListener('click',ev=>{
    if(!ev.detail || !ev.target.closest('button[data-date]')) return;
    const chosen=q('#dates button[aria-pressed="true"][data-date]');
    if(!chosen) return;
    const box=q('#plans').getBoundingClientRect();
    const move=Math.min(box.top+Math.min(box.height,240)+20-innerHeight,chosen.getBoundingClientRect().top-16);
    if(move>0) window.scrollBy({top:move,behavior:matchMedia('(prefers-reduced-motion: no-preference)').matches?'smooth':'auto'});
  });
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
  main.innerHTML=`<div class="wrap inner">${head('camera',label(page),t('마친 사업의 모습을 사진과 글로 기록합니다.','A record of past events in words and photos.'))}
  ${list.length?`<ul>${list.map(x=>card(x,page)).join('')}</ul>`:empty('stories',t('아직 등록된 사업 스케치가 없습니다.','No recaps have been posted.'),`<a class="more" href="${hash('events')}">${t('사업 일정 보기','View schedule')} ${arrow}</a>`)}</div>`;
}
function library(){
  const gallery=page==='gallery';
  const list=data[page].slice().sort((a,b)=>Number(b.year||0)-Number(a.year||0));
  const fields=gallery?[]:[['year',t('연도','Year')],['genre',t('장르','Genre')],['prize',t('상','Prize')]];
  const desc=gallery?t('재학생이 보내 주신 작품을 홍보편집국에서 확인한 뒤 소개합니다.','Student submissions are reviewed by the editorial team before publication.'):t('역대 공모전과 대회에서 수상한 작품을 소개합니다.','Explore award-winning works from past competitions.');
  main.innerHTML=`<div class="wrap inner">
    ${head(gallery?'palette':'medal',label(page),desc)}
    <form class="catalog ${gallery?'gallery':''}" role="search">
    <label class="search">${icon('search')}<input type="search" id="term" aria-label="${t('작품 제목 또는 작가 이름','Title or author')}" placeholder="${t('작품 제목 또는 작가 이름','Title or author')}" maxlength="120"></label>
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
      list.length?empty('search',t('검색 결과가 없습니다.','No matches.'),t('검색어나 선택한 조건을 바꿔 보세요.','Try a different search or filter.')):
      gallery?empty('gallery',t('아직 전시 중인 작품이 없습니다.','There are no works on display yet.'),t('작품을 보내 주신 학우가 공개에 동의한 내용만 소개합니다.','We only feature material approved for display by its creator.')):
      empty('awards',t('아직 등록된 수상작이 없습니다.','No award winners have been posted.'),t('공개 동의를 받은 작품부터 차례로 소개합니다.','We will publish works as we receive permission.'));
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
      ${Number.isInteger(d.icon)?icon(departmentArt[d.icon] || 'diary'):''}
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
  main.innerHTML=`<div class="wrap inner about">${head('diary',label(page))}
  <div class="aboutHero">
    ${img('humanities','portrait')}
    <div><h2>${lines(data.motto)}</h2>
    <p>${lines(data.intro)}</p>
    ${insta()}</div>
    ${img('seal','seal',t('중앙대학교 인문대학 문양','College of Humanities emblem'))}
  </div>
  ${organization()}
  <h2 class="aboutTitle">${t('운율의 공약','Our pledges')}</h2>
  <ol class="pledges">${data.pledges.map((p,i)=>`<li>${icon(['community','books','website','bell'][i]||'diary')}<div><h3>${txt(p.title)}</h3><p>${lines(p.body)}</p></div></li>`).join('')}</ol>
  </div>`;
}
function detail(kind,id){
  const x=data[kind][id], event=kind==='events', work=kind==='awards'||kind==='gallery';
  const pair=(name,val)=>val?`<dt>${name}</dt><dd>${val}</dd>`:'';
  const meta=event?pair(t('대상','Eligibility'),txt(x.eligibility))+pair(t('신청 시작','Opens'),fmt(x.start,true))+pair(t('신청 마감','Deadline'),fmt(x.deadline,true))+pair(t('행사일','Event'),eventDays(x).map((d,i,a)=>`<span class="day">${escape(runText(d,!i||a[i-1].to.slice(0,4)!==d.from.slice(0,4)))}</span>`).join(', '))+pair(t('장소','Venue'),txt(x.place))+pair(t('문의','Contact'),txt(x.contact)):
    work?pair(t('작가','Artist'),txt(x.author))+pair(t('작가 소개','About the artist'),txt(x.bio))+pair(t('연도','Year'),txt(x.year))+pair(t('대회','Competition'),txt(x.contest))+pair(t('장르','Genre'),txt(x.genre))+pair(t('상','Prize'),txt(x.prize)):
      pair(t('행사일','Event'),fmt(x.date,true));
  const imageList=Array.isArray(x.images)?x.images.filter(i=>safe(i?.src)):[];
  if(safe(x.cover) && !imageList.some(i=>i.src===x.cover)) imageList.unshift({src:x.cover,alt:x.alt});
  const caption=safe(value(x.captions));
  dialog.innerHTML=`<div class="modalHead"><strong>${event?t('사업 일정','Council event'):label(kind)}</strong><button data-close aria-label="${t('닫기','Close')}" autofocus>${closeIcon}</button></div>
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
  else if(['events','home'].includes(page)&&data.events.some(e=>[deadline(e),timeKST(e.start),...eventDays(e).map(d=>d.end)].some(d=>d>=now&&d<time)))render(false);
}
setInterval(refresh,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})();

