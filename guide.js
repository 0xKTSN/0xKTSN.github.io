/* Navigation par ancres natives, le contenu reste accessible sans JavaScript. */
(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const all = sel => Array.from(document.querySelectorAll(sel));
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const active=$('.view.active');
  if(location.protocol==='file:'){
    for(const a of all('a[href^="./"]'))a.href='index.html'+a.hash;
  }
  for(const entry of all('.word'))entry.tabIndex=-1;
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
  if($('.cards'))try{layout(localStorage.getItem('vs-view')==='list')}catch{}
  for(const key of ['grid','list'])if(byId(key))byId(key).onclick = () => {layout(key==='list');store('view',key)};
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
    if(!input)return ()=>{};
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
  const navLinks=all('.contents a').map(link=>({link,node:byId(link.hash.slice(1))}));
  let scheduled=false;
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
  // Liens profonds, filtres et sommaire de la page actuelle.
  function reveal(hash, first=false){
    closeOverlays();
    const id=hash.slice(1);
    const target=byId(id);
    if(!target){onScroll();return}
    const word=target.classList.contains('word');
    if(word){
      if(target.hidden)clearLex();
      target.open=true;
    }
    if(target.classList.contains('ref')&&target.hidden)clearBib();
    if(media.matches) all('.contents details').forEach(el=>el.open=false);
    function align(){
      if(hash===location.hash){
        target.scrollIntoView({block:'start'});
        onScroll();
      }
    }
    if(hash){
      if(word||!first)target.focus({preventScroll:true});
      align();
      if(first)document.fonts.ready.then(align);
    }
  }
  $('#top').onclick=()=>{window.scrollTo(0,0);active.focus({preventScroll:true})};
  window.addEventListener('hashchange',()=>reveal(location.hash));
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  window.addEventListener('pageshow',()=>{
    try{theme(localStorage.getItem('vs-theme')==='nuit')}catch{}
    onScroll();
  });
  const make=(key,txt,cls='')=>{const el=document.createElement(key);el.textContent=txt;el.className=cls;return el};
  // Le fichier de recherche n'est chargé qu'à la première utilisation.
  const entries=[];
  const base=new URL(document.currentScript.src);
  let pending=null;
  function data(){
    if(pending)return pending;
    pending=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('recherche.js'+base.search,base).href;
      script.onload=()=>{
        const db=window.guideData;
        if(!db){pending=null;reject();return}
        function index(href,group,label,detail){
          entries.push({href,group,label,detail,heading:fold(label),text:fold(label+' '+detail)});
        }
        for(const row of db.parts)index(...row);
        for(const [id,[name,jp,category,summary,definition]] of Object.entries(db.words)){
          index('lexique-shinto.html#mot-'+id,'Lexique',name+' · '+jp,summary+' — '+definition);
        }
        for(const r of db.refs) index('sources.html#ref-'+r.id,'Source '+r.id,r.titre,r.institution);
        resolve(db);
      };
      script.onerror=()=>{pending=null;script.remove();reject()};
      document.head.append(script);
    });
    return pending;
  }
  async function popup(link){
    const id=link.hash.slice(1);
    try{
      const db=await data();
      if(finder.open||gloss.open||pop.open)return;
      if(link.classList.contains('deflink')){
        const [name,jp,,,definition]=db.words[id.slice(4)];
        const kanji=make('span',jp);
        kanji.lang='ja';
        $('#glossary').replaceChildren(make('span',name,'wordname'),kanji,make('p',definition));
        $('#openword').href=link.href;
        gloss.showModal();
      }else{
        const r=db.refs.find(row=>row.id===Number(id.slice(4)));
        const row=make('div','','ref');
        const a=make('a',r.titre+' ↗');a.href=r.url;a.rel='noopener noreferrer';a.target='_blank';
        row.append(make('span',r.institution,'by'),a,make('span',r.lang+(r.url.includes('.pdf')?' · PDF':''),'lang'));
        $('#citation').replaceChildren(row);
        $('#source-pop .kicker').textContent='Référence '+r.id;
        $('#allrefs').href=link.href;
        pop.showModal();
      }
    } catch {location.assign(link.href)}
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href]');
    if(!link||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented)return;
    if(link.matches('.deflink,.cite')&&gloss.showModal){
      e.preventDefault();popup(link);return;
    }
    closeOverlays();
    if(link.hash && link.pathname===location.pathname && link.hash===location.hash){
      e.preventDefault();reveal(link.hash);
    }
  });
  const results=$('#results');

  function search(){
    const q=fold(query.value);
    const list=q?entries.filter(v=>contains(v.text,q)).sort((a,b)=>score(b)-score(a)):
      ['#mot-kami','#installer','#grotte','#hommage'].map(hash=>entries.find(v=>v.href.endsWith(hash))).filter(Boolean);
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
  $('#search').onclick=()=>{
    closeOverlays();query.value='';results.replaceChildren();finder.showModal();query.focus();
    $('#hits').textContent='Chargement…';
    data().then(search).catch(()=>{$('#hits').textContent='Recherche indisponible. Consultez le sommaire ou le lexique.'});
  };
  query.oninput=()=>{if(entries.length)search()};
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
  reveal(location.hash,true);
})();

