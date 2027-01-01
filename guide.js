/* Navigation par ancres natives, le contenu reste accessible sans JavaScript. */
(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const all = sel => Array.from(document.querySelectorAll(sel));
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const views = all('.view');
  let active;
  const drawer = $('#mainnav'), menu = $('.chapmenu');
  const media = matchMedia('(max-width:760px)');
  const fold = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[’'·.\s/_–—-]+/g,' ').trim();
  const contains = (str,q) => q.split(' ').every(token=>str.includes(token));
  const store = (k,v) => {try{ localStorage.setItem('vs-'+k,v); } catch {}};
  function theme(night) {
    root.dataset.theme = night ? 'nuit' : 'jour';
    const name=night?'Mode jour':'Mode nuit';
    $('#mode').title=name;
    $('#mode').setAttribute('aria-label','Activer le '+name.toLowerCase());
    $('meta[name=theme-color]').content=night?'#162120':'#faf8f3';
  }
  theme(root.dataset.theme==='nuit');
  $('#mode').onclick = () => {theme(root.dataset.theme!=='nuit');store('theme',root.dataset.theme)};
  function layout(list){
    $('.cards').classList.toggle('aslist',list);
    $('#grid').setAttribute('aria-pressed',String(!list));
    $('#list').setAttribute('aria-pressed',String(list));
  }
  try{layout(localStorage.getItem('vs-view')==='list')}catch{}
  for(const key of ['grid','list']) byId(key).onclick = () => {layout(key==='list');store('view',key)};
  function mobile(open){
    drawer.classList.toggle('shown',open);
    $('#mobile').setAttribute('aria-expanded',String(open));
    if(!open) menu.open=false;
  }
  $('#mobile').onclick=()=>mobile(!drawer.classList.contains('shown'));
  function resize(){ mobile(false); all('.contents details').forEach(el=>el.open=!media.matches) }
  resize();
  media.addEventListener('change',resize);
  document.addEventListener('click',event=>{
    if(!event.target.closest('.chapmenu')) menu.open=false;
    if(!event.target.closest('#mainnav,#mobile')) mobile(false);
  });
  document.addEventListener('focusin',event=>{
    if(!drawer.contains(event.target)&&!event.target.closest('#mobile'))mobile(false);
  });
  const finder=$('#finder'), query=$('#query'), pop=$('#source-pop'), gloss=$('#gloss-pop');
  function closeOverlays(){
    mobile(false);
    for(const d of [finder,pop,gloss]) if(d.open) d.close();
  }
  all('.dismiss').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
  for(const d of [finder,pop,gloss]) d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const rect=d.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
  });
  function filterSet(key,selector,label){
    const rows = all(selector).map(el=>({el,text:fold(el.textContent),cat:el.dataset.cat}));
    const input=byId(key+'-q'), sel=byId(key+'-filter'), clear=byId(key+'-clear');
    function update(){
      let n=0;
      const q=fold(input.value);
      for(const row of rows){
        const match=key==='bib' && /^\d+$/.test(q) ? row.el.id==='ref-'+Number(q) : contains(row.text,q);
        row.el.hidden=!match || !!(sel.value&&sel.value!==row.cat);
        if(!row.el.hidden)n++;
      }
      byId(key+'-count').textContent = n ? n+' '+label+(n>1?'s':'')+' sur '+rows.length : 'Aucun résultat';
      clear.hidden=!(q||sel.value);
    }
    function reset(){ input.value='';sel.value='';update() }
    input.oninput=sel.onchange=update;
    clear.onclick=()=>{reset();input.focus()};
    update();
    return reset;
  }
  const clearLex=filterSet('lex','.word','terme'), clearBib=filterSet('bib','.ref-list>.ref','référence');
  const title=document.title;
  let navLinks=[],scheduled=false;
  function onScroll(){
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{
      scheduled=false;
      const h=root.scrollHeight-innerHeight;
      $('#progress').style.width=active.id==='accueil'||h<1?'0':Math.min(100,Math.max(0,scrollY*100/h))+'%';
      $('#top').hidden=scrollY<550;
      let current=navLinks[0];
      for(const p of navLinks) if(p.node.getBoundingClientRect().top<innerHeight*.32)current=p;
      for(const p of navLinks)p.link.classList.toggle('here',p===current);
    });
  }
  function show(hash,first=false){
    closeOverlays();
    let id=hash.slice(1);
    try{id=decodeURIComponent(id)}catch{}
    let target=byId(id);
    if(id==='contenu'&&active)target=active;
    let page=target?.closest('.view');
    if(!page){page=$('#accueil');target=page}
    active=page;
    for(const x of views)x.classList.toggle('active',x===active);
    if(target.classList.contains('word')){
      if(target.hidden)clearLex();
      target.open=true;
    }
    if(target.classList.contains('ref')&&target.hidden)clearBib();
    if(media.matches)page.querySelectorAll('.contents details').forEach(el=>el.open=false);
    navLinks=[...page.querySelectorAll('.contents a')].map(link=>({link,node:byId(link.hash.slice(1))}));
    all('#mainnav [aria-current]').forEach(a=>a.removeAttribute('aria-current'));
    const direct=all('#mainnav>a').find(el=>el.hash==='#'+page.id);
    (direct||$('.chapmenu summary')).setAttribute('aria-current','page');
    const chosen=all('.chapmenu a').find(el=>el.hash==='#'+page.id);
    if(chosen)chosen.setAttribute('aria-current','page');
    document.title=page.id==='accueil'?title:page.dataset.title+' — Vivre le shintō';
    if(!first||hash)target.focus({preventScroll:true});
    const align=()=>{
      if(active!==page)return;
      if(target===page)window.scrollTo(0,0);
      else target.scrollIntoView({block:'start'});
      onScroll();
    };
    align();
    if(first&&target!==page)document.fonts.ready.then(align);
  }
  $('#top').onclick=()=>{window.scrollTo(0,0);active.focus({preventScroll:true})};
  const go=hash=>{
    const loc=location.hash||'#accueil';
    const state={y:scrollY,hash:loc};
    try {
      history.replaceState(state,'',location.href);
      if(hash!==loc)history.pushState(null,'',hash);
      show(hash);
    } catch {location.hash=hash;show(hash)}
  };
  if('scrollRestoration'in history) history.scrollRestoration='manual';
  window.addEventListener('popstate',e=>{
    show(location.hash);
    if(e.state?.hash===(location.hash||'#accueil')){window.scrollTo(0,e.state.y);onScroll()}
  });
  window.addEventListener('hashchange',()=>{if(!history.state?.hash)show(location.hash)});
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if(!link||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented)return;
    if(link.classList.contains('deflink')&&gloss.showModal){
      e.preventDefault();
      const entry=byId(link.hash.slice(1));
      const term=entry.querySelector('.wordname').cloneNode(true);
      const kanji=entry.querySelector('[lang=ja]').cloneNode(true);
      const content=entry.querySelector('.definition p').cloneNode(true);
      content.querySelector('sup')?.remove();
      $('#glossary').replaceChildren(term,kanji,content);
      $('#openword').href=link.hash;
      gloss.showModal();
      return;
    }
    if(link.classList.contains('cite')&&pop.showModal){
      e.preventDefault();
      const entry=byId(link.hash.slice(1));
      const row=entry.cloneNode(true);
      row.removeAttribute('id');row.removeAttribute('tabindex');row.hidden=false;
      $('#citation').replaceChildren(row);
      $('#source-pop .kicker').textContent='Référence '+entry.querySelector('.id').textContent;
      $('#allrefs').href=link.hash;
      pop.showModal();
      return;
    }
    e.preventDefault();closeOverlays();
    if(link.hash==='#contenu') {active.focus({preventScroll:true});window.scrollTo(0,0);return}
    go(link.hash);
  });
  // Index en mémoire. Les requêtes ne sont ni enregistrées ni envoyées.
  const entries=[];
  const plainText=el=>{const copy=el.cloneNode(true);copy.querySelectorAll('sup').forEach(n=>n.remove());return copy.textContent.trim()};
  function index(el,group,label,detail){
    entries.push({href:'#'+el.id,group,label,detail,heading:fold(label),text:fold(label+' '+detail)});
  }
  for(const el of all('.passage')){
    const name=el.closest('article').dataset.title;
    const txt=[...el.querySelectorAll('h3,p,li,blockquote')].map(plainText).join(' ');
    index(el,name,el.querySelector('h2').textContent,txt);
  }
  for(const el of all('.word'))index(el,'Lexique',el.querySelector('.wordname').textContent+' · '+el.querySelector('[lang=ja]').textContent,
     el.querySelector('.meaning').textContent+' — '+plainText(el.querySelector('.definition p')));
  for(const el of all('.ref-list .ref'))index(el,'Source '+el.querySelector('.id').textContent,el.querySelector('a').textContent,el.querySelector('.by').textContent);
  const make=(key,txt,cls='')=>{const el=document.createElement(key);el.textContent=txt;el.className=cls;return el};
  const results=$('#results');
  function search(){
    const q=fold(query.value);
    const list=q?entries.filter(v=>contains(v.text,q)).sort((a,b)=>score(b)-score(a)):
      ['#mot-kami','#installer','#grotte','#hommage'].map(hash=>entries.find(v=>v.href===hash)).filter(Boolean);
    function score(v){return (v.heading.startsWith(q)?12:v.heading.includes(q)?8:v.text.includes(q)?4:0)-(v.group.startsWith('Source')?2:0)}
    $('#hits').textContent=q?(list.length?list.length+' résultat'+(list.length===1?'':'s'):'Aucun résultat. Essayez un autre mot.'):'Suggestions';
    results.replaceChildren();
    for(const match of list){
      const a=make('a','','match');a.href=match.href;
      const text=match.detail;
      const start=Math.max(0,fold(text).indexOf(q)-40);
      const snippet=(start?'…':'')+text.slice(start,start+122)+(text.length>start+122?'…':'');
      a.append(make('small',match.group),make('strong',match.label),make('span',snippet,'snippet'));
      results.append(a);
    }
    finder.scrollTop=0;
  }
  $('#search').onclick=()=>{closeOverlays();query.value='';search();finder.showModal();query.focus()};
  query.oninput=search;
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(finder.open||pop.open||gloss.open){e.preventDefault();closeOverlays();return}
      if(menu.open){menu.open=false;menu.querySelector('summary').focus()}
      else if(drawer.classList.contains('shown')){mobile(false);$('#mobile').focus()}
    }
    if(finder.open){
      if(e.key==='Enter'&&e.target===query){e.preventDefault();results.firstElementChild?.click()}
      if(['ArrowDown','ArrowUp'].includes(e.key)&&results.childElementCount){
        e.preventDefault();
        const next=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;
        if(e.target===query)results.firstElementChild.focus();
        else if(e.target.classList.contains('match'))(next||query).focus();
      }
    } else if(!pop.open&&!gloss.open&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,select,textarea,[contenteditable]')){
      e.preventDefault();$('#search').click();
    }
  });
  let opened=[];
  all('.print').forEach(b=>b.onclick=()=>window.print());
  window.addEventListener('beforeprint',()=>{opened=all('.active .word:not([open]),.active .method details:not([open])');opened.forEach(d=>d.open=true)});
  window.addEventListener('afterprint',()=>{opened.forEach(d=>d.open=false);opened=[]});
  root.classList.add('js');
  show(location.hash,true);
})();

