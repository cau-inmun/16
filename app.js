(() => {
'use strict';
const data = window.UNYUL;
const q = s => document.querySelector(s);
const main = q('#main'), dialog = q('#detail');
let lang = 'ko', page = 'home', day = '', season, clearReader;
let now = Date.now();
const t = (ko,en) => lang === 'en' ? en : ko;
const value = a => String((a && typeof a === 'object' ? a[lang] || a.ko || a.en : a) || '');
const escape = a => String(a ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt = a => escape(value(a));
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
const insta = (text='@cau_inmun') => `<a class="insta" href="${safe(data.instagram)}" rel="noopener noreferrer" target="_blank">${camera} ${text} ${external}<span class="sr">${t('새 창','New tab')}</span></a>`;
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
      ${img('logo')}<span>${t('중앙대학교','Chung-Ang University')}<b>${t('제16대 인문대학 학생회','16th Humanities Council')}</b></span>
    </a>
    <nav id="menu" aria-label="${t('주 메뉴','Main menu')}">${sections.map(s=>`<a href="${hash(s)}"${s===page?' aria-current="page"':''}>${label(s)}</a>`).join('')}</nav>
    <div class="tools">
      <a id="language" href="${hash(page,t('en','ko'))}" hreflang="${t('en','ko')}" aria-label="${t('View in English','한국어로 보기')}">${globe}${t('EN','한국어')}</a>
      <button id="toggle" aria-controls="menu" aria-expanded="false" aria-label="${t('메뉴','Menu')}">${svg('<path d="M3 6h18M3 12h18M3 18h18"/>',25)}</button>
    </div>
  </div>`;
  q('#footer').innerHTML=`<div class="wrap foot"><a href="${hash('home')}" aria-label="${label('home')}">${img('logo-white')}</a>
    <p>${t('중앙대학교 제16대 인문대학 학생회 운율','Unyul · 16th Student Council<br>College of Humanities, Chung-Ang University')}</p>
    ${insta()}
  </div>`;
  q('#toggle').onclick=()=>toggleMenu(q('#toggle').getAttribute('aria-expanded')!=='true');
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
  const d=new Date(day+'T00:00:00+09:00');
  const date=d.toLocaleDateString(t('ko-KR','en-US'),{timeZone:'Asia/Seoul',year:'numeric',month:t('long','short'),day:'numeric',weekday:t('long','short')});
  return `<section class="diary" aria-labelledby="motto">
    <div class="rings" aria-hidden="true">${'<i></i>'.repeat(16)}</div>
    <div class="dateline">
      <time datetime="${day}">${date}</time>
      <div class="seasons" role="group" aria-label="${t('계절 그림 선택','Choose an illustration')}">
        <span id="seasonText" aria-live="polite"></span>
        ${seasons.map((s,i)=>`<button data-season="${i}" title="${t(...seasonsText[i])}" aria-label="${t(...seasonsText[i])}">${svg(drawings[i],22)}</button>`).join('')}
      </div>
    </div>
    <div class="landscape">
      <img class="scene" alt="" src="${asset(seasons[season]+'.webp')}" fetchpriority="high">
      <h1 id="motto">${t('인문을 잇는 선율,<br>일상을 바꾸는 <em>운율</em>','Humanities in harmony.<br>A new rhythm for <em>each day.</em>')}</h1>
    </div>
  </section>`;
}
function setSeason(index) {
  season=index;
  const name=seasons[index];
  q('.landscape').dataset.season=name;
  q('.scene').src=asset(name+'.webp');
  q('#seasonText').textContent=t(...seasonsText[index]);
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
      <h2>${icon(20)}${t('마감이 가까운 사업','Upcoming deadlines')}</h2>
      <a class="more" href="${hash('events')}">${t('전체 일정','Schedule')} ${arrow}</a></div>
      <div class="lined">${soon.length?`<ul>${soon.map(e=>eventRow(e,true)).join('')}</ul>`:empty(35,t('지금은 마감이 가까운 사업이 없습니다.','No upcoming deadlines.'),t('새 일정은 이곳에서 안내해 드립니다.','New dates will appear here.'))}</div>
    </section>
    <a class="postcard" href="${hash('about')}">
      <span><b>${t('반갑습니다!<br>운율입니다.','Hello!<br>We’re Unyul.')}</b>
      <span class="more">${t('학생회 공약 보기','Our pledges')} ${arrow}</span></span>
      ${img('humanities','puang')}
    </a>
  </div>
  <nav class="shortcuts" aria-label="${t('기록과 작품','Stories and works')}">
  ${[['stories',27,'지난 사업을 사진과 글로 만나 보세요.','Revisit past events in photos and words.'],['awards',15,'역대 공모전과 대회 수상작을 모읍니다.','Explore works from past competitions.'],['gallery',72,'인문대학 학우들의 창작물을 소개합니다.','Discover work by Humanities students.']].map(([k,i,ko,en])=>`<a href="${hash(k)}">${icon(i)}<span><b>${label(k)}</b><small>${t(ko,en)}</small></span>${arrow}</a>`).join('')}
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
const pledges=[
  [7,'인문대학 내 연결 확장','전공의 특성을 살린 전시와 토론, 발표 프로그램을 마련하고 소모임 성과 발표회를 엽니다.','Connecting the college','Exhibitions, discussions and presentations will bring different disciplines together. Student groups will also have a chance to share their work.','stories'],
  [36,'학생 창작물 아카이브 구축','역대 문학공모전 수상작을 모아 보관하고 재학생의 작품을 전시합니다.','A student archive','We will collect past literary competition winners and exhibit original work by current students.','awards'],
  [3,'인문대학 웹사이트 구축','학생회 사업과 공지를 한곳에 모아 학우들이 필요한 정보를 쉽게 찾을 수 있도록 합니다.','A website for the college','We will bring council projects and notices together so students can find the information they need.','events'],
  [4,'인문학 골든벨 개최','인문대학 학우들이 함께 참여하는 퀴즈 대회를 엽니다.','Humanities Golden Bell','We will host a college-wide quiz for Humanities students.','']
];
function about(){
  main.innerHTML=`<div class="wrap inner about">${head(7,label(page))}
  <div class="aboutHero">
    ${img('humanities','portrait')}
    <div><h2>${t('인문을 잇는 선율,<br>일상을 바꾸는 운율','Humanities in harmony.<br>A new rhythm for each day.')}</h2>
    <p>${t('중앙대학교 제16대 인문대학 학생회 운율입니다.','We are Unyul, the 16th Student Council of the College of Humanities at Chung-Ang University.')}</p>
    ${insta()}</div>
    ${img('seal','seal',t('중앙대학교 인문대학 문양','College of Humanities emblem'))}
  </div>
  <h2 class="pledgeTitle">${t('운율의 공약','Our pledges')}</h2>
  <ol class="pledges">${pledges.map(([n,ko,body,en,eng])=>`<li>${icon(n)}<div><h3>${t(ko,en)}</h3><p>${t(body,eng)}</p></div></li>`).join('')}</ol>
  </div>`;
}
function detail(kind,id){
  const x=data[kind][id], event=kind==='events', work=kind==='awards'||kind==='gallery';
  const pair=(name,val)=>val?`<dt>${name}</dt><dd>${val}</dd>`:'';
  const meta=event?pair(t('대상','Eligibility'),txt(x.eligibility))+pair(t('신청 시작','Opens'),fmt(x.start,true))+pair(t('신청 마감','Deadline'),fmt(x.deadline,true))+pair(t('행사일','Event'),fmt(x.date,true))+pair(t('장소','Venue'),txt(x.place))+pair(t('문의','Contact'),txt(x.contact)):
    work?pair(t('작가','Artist'),txt(x.author))+pair(t('작가 소개','About the artist'),txt(x.bio))+pair(t('연도','Year'),txt(x.year))+pair(t('대회','Competition'),txt(x.contest))+pair(t('장르','Genre'),txt(x.genre))+pair(t('상','Prize'),txt(x.prize)):
      pair(t('행사일','Event'),fmt(x.date,true));
  const imageList=x.images || (x.cover?[{src:x.cover,alt:x.alt}]:[]);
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
  const a=ev.target.closest('a');
  if (a?.classList.contains('skip')) {ev.preventDefault();main.focus();return;}
  if(q('#menu').classList.contains('open')&&!ev.target.closest('#toggle')) toggleMenu(false);
  if (a && a.hash===location.hash && !ev.ctrlKey && !ev.metaKey){ev.preventDefault();window.scrollTo(0,0);main.focus({preventScroll:true});}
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

