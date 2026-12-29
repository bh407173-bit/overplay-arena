/* Game Hub front end: catalogue browsing, search, provider filter and game sheet. */
(function(){
  'use strict';
  var PAGE_SIZE=60;
  var state={data:null,games:[],view:[],shown:0,category:'All',vendor:'',query:'',sort:'popular'};

  var el={
    brand:document.getElementById('brand'),
    headline:document.getElementById('headline'),
    subheading:document.getElementById('subheading'),
    bannerBadge:document.getElementById('bannerBadge'),
    notice:document.getElementById('notice'),
    categories:document.getElementById('categories'),
    vendor:document.getElementById('vendor'),
    sort:document.getElementById('sorttabs'),
    grid:document.getElementById('grid'),
    empty:document.getElementById('empty'),
    more:document.getElementById('more'),
    search:document.getElementById('search'),
    sheet:document.getElementById('sheet'),
    sheetClose:document.getElementById('sheetClose'),
    sheetImg:document.getElementById('sheetImg'),
    sheetVendor:document.getElementById('sheetVendor'),
    sheetCategory:document.getElementById('sheetCategory'),
    sheetTitle:document.getElementById('sheetTitle'),
    sheetNote:document.getElementById('sheetNote'),
    sheetPlay:document.getElementById('sheetPlay'),
    sheetMessage:document.getElementById('sheetMessage'),
    balance:document.getElementById('balance'),
    balanceValue:document.getElementById('balanceValue'),
    sheetCard:document.querySelector('.sheet__card')
  };
  var active=null;

  function text(node,value){node.textContent=value==null?'':String(value)}
  function clear(node){while(node.firstChild)node.removeChild(node.firstChild)}

  function applySettings(){
    var s=state.data.settings||{};
    document.documentElement.style.setProperty('--accent',s.accent||'#FF5A3D');
    text(el.brand,s.brand||'Game Hub');
    text(el.headline,s.headline||'Game Hub');
    text(el.subheading,s.subheading||'');
    document.title=(s.brand?s.brand+' · ':'')+(s.headline||'Game Hub');
    if(s.announcement){text(el.notice,s.announcement);el.notice.hidden=false}else el.notice.hidden=true;
    text(el.bannerBadge,(state.data.total||0).toLocaleString()+' games');
  }

  function renderChips(){
    clear(el.categories);
    var cats=[{id:'All',name:'All',count:state.data.total}].concat(state.data.categories||[]);
    cats.forEach(function(c){
      var b=document.createElement('button');
      b.type='button';b.className='chip'+(state.category===c.id?' active':'');
      b.appendChild(document.createTextNode(c.name));
      var small=document.createElement('small');small.textContent=String(c.count);b.appendChild(small);
      b.addEventListener('click',function(){state.category=c.id;renderChips();apply()});
      el.categories.appendChild(b);
    });
  }

  function renderVendors(){
    clear(el.vendor);
    var all=document.createElement('option');all.value='';all.textContent='All providers';el.vendor.appendChild(all);
    (state.data.vendors||[]).forEach(function(v){
      var o=document.createElement('option');o.value=v.code;o.textContent=v.name;el.vendor.appendChild(o);
    });
    el.vendor.value=state.vendor;
  }

  function apply(){
    var q=state.query.trim().toLowerCase();
    state.view=state.games.filter(function(g){
      if(state.category!=='All'&&g.category!==state.category)return false;
      if(state.vendor&&g.vendor!==state.vendor)return false;
      if(q&&(g.name.toLowerCase().indexOf(q)<0&&(g.vendorName||'').toLowerCase().indexOf(q)<0))return false;
      return true;
    });
    if(state.sort==='az')state.view=state.view.slice().sort(function(a,b){return a.name.localeCompare(b.name)});
    else state.view=state.view.slice().sort(function(a,b){return (b.featured?1:0)-(a.featured?1:0)||a.name.localeCompare(b.name)});
    state.shown=0;clear(el.grid);el.empty.hidden=state.view.length>0;
    renderMore();
  }

  function renderMore(){
    var next=state.view.slice(state.shown,state.shown+PAGE_SIZE);
    var frag=document.createDocumentFragment();
    next.forEach(function(g){frag.appendChild(card(g))});
    el.grid.appendChild(frag);
    state.shown+=next.length;
    el.more.hidden=state.shown>=state.view.length;
  }

  function card(g){
    var b=document.createElement('button');
    b.type='button';b.className='card';
    var media=document.createElement('div');media.className='card__media';
    var img=document.createElement('img');img.loading='lazy';img.alt=g.name;img.src=g.image||'';
    img.addEventListener('error',function(){img.style.visibility='hidden'});
    media.appendChild(img);
    if(g.featured){var f=document.createElement('span');f.className='card__fav';f.textContent='HOT';media.appendChild(f)}
    var body=document.createElement('div');body.className='card__body';
    var name=document.createElement('div');name.className='card__name';name.textContent=g.name;
    var vendor=document.createElement('div');vendor.className='card__vendor';vendor.textContent=g.vendorName||g.vendor;
    body.appendChild(name);body.appendChild(vendor);
    b.appendChild(media);b.appendChild(body);
    b.addEventListener('click',function(){openSheet(g)});
    return b;
  }

  function openSheet(g){
    active=g;
    el.sheetImg.src=g.image||'';el.sheetImg.alt=g.name;
    text(el.sheetTitle,g.name);text(el.sheetVendor,g.vendorName||g.vendor);text(el.sheetCategory,g.category);
    text(el.sheetNote,'Provided by '+(g.vendorName||g.vendor)+'.');
    el.sheetMessage.hidden=true;el.sheetMessage.textContent='';
    el.sheet.hidden=false;
  }
  function closeSheet(){el.sheet.hidden=true;active=null}

  function play(){
    if(!active)return;
    el.sheetPlay.disabled=true;
    fetch('/api/hub/play',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:active.id})})
      .then(function(r){return r.json().then(function(j){return {ok:r.ok,body:j}})})
      .then(function(res){
        el.sheetPlay.disabled=false;
        var msg=(res.body&&(res.body.message||res.body.error))||'Unable to open that game right now.';
        el.sheetMessage.textContent=msg;el.sheetMessage.hidden=false;
      })
      .catch(function(){
        el.sheetPlay.disabled=false;
        el.sheetMessage.textContent='Unable to open that game right now.';el.sheetMessage.hidden=false;
      });
  }

  function load(){
    fetch('/api/hub').then(function(r){return r.json()}).then(function(data){
      state.data=data;state.games=data.games||[];
      applySettings();renderChips();renderVendors();apply();
    }).catch(function(){
      text(el.subheading,'The game hub could not be loaded. Reload the page to try again.');
    });
    fetch('/api/me').then(function(r){return r.ok?r.json():null}).then(function(me){
      if(me&&typeof me.pts==='number'){text(el.balanceValue,me.pts.toLocaleString());el.balance.hidden=false}
    }).catch(function(){});
  }

  el.search.addEventListener('input',function(){state.query=el.search.value;apply()});
  el.vendor.addEventListener('change',function(){state.vendor=el.vendor.value;apply()});
  el.sort.addEventListener('click',function(ev){
    var btn=ev.target.closest('button[data-sort]');if(!btn)return;
    state.sort=btn.getAttribute('data-sort');
    Array.prototype.forEach.call(el.sort.querySelectorAll('button'),function(b){b.classList.toggle('active',b===btn)});
    apply();
  });
  el.more.addEventListener('click',renderMore);
  el.sheetClose.addEventListener('click',closeSheet);
  el.sheet.addEventListener('click',function(ev){if(ev.target===el.sheet)closeSheet()});
  el.sheetPlay.addEventListener('click',play);
  document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&!el.sheet.hidden)closeSheet()});

  load();
})();
