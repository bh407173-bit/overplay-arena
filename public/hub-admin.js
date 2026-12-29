/* Game Hub control panel: catalogue switches, ordering, titles, bulk actions and hub settings. */
(function(){
  'use strict';
  var PAGE=50;
  var data=null, page=0, filtered=[];

  var el={
    loginBox:document.getElementById('loginBox'), app:document.getElementById('app'),
    loginForm:document.getElementById('loginForm'), loginUser:document.getElementById('loginUser'),
    loginPass:document.getElementById('loginPass'), loginError:document.getElementById('loginError'),
    who:document.getElementById('who'), logout:document.getElementById('logout'),
    stats:document.getElementById('stats'),
    sBrand:document.getElementById('sBrand'), sHeadline:document.getElementById('sHeadline'),
    sSub:document.getElementById('sSub'), sAnnounce:document.getElementById('sAnnounce'),
    sAccent:document.getElementById('sAccent'), sSports:document.getElementById('sSports'),
    saveSettings:document.getElementById('saveSettings'), settingsMsg:document.getElementById('settingsMsg'),
    q:document.getElementById('q'), fCategory:document.getElementById('fCategory'),
    fVendor:document.getElementById('fVendor'), fStatus:document.getElementById('fStatus'),
    refresh:document.getElementById('refresh'), rows:document.getElementById('rows'),
    prev:document.getElementById('prev'), next:document.getElementById('next'), pageInfo:document.getElementById('pageInfo'),
    bulkMsg:document.getElementById('bulkMsg'), resetAll:document.getElementById('resetAll')
  };

  function api(path,body){
    var opts=body===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};
    return fetch('/api'+path,opts).then(function(r){
      return r.json().catch(function(){return {}}).then(function(j){
        if(!r.ok)throw Object.assign(new Error(j.error||'Request failed.'),{status:r.status});
        return j;
      });
    });
  }
  function text(n,v){n.textContent=v==null?'':String(v)}
  function clear(n){while(n.firstChild)n.removeChild(n.firstChild)}
  function makeElement(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}

  function showLogin(err){
    el.loginBox.hidden=false;el.app.hidden=true;el.logout.hidden=true;
    if(err){el.loginError.textContent=err;el.loginError.hidden=false}else el.loginError.hidden=true;
  }

  function boot(){
    api('/me').then(function(me){
      if(!me||!me.id||(me.role!=='admin'&&me.role!=='game_change'))return showLogin();
      text(el.who,me.username+' · '+me.role);el.logout.hidden=false;
      el.loginBox.hidden=true;el.app.hidden=false;
      return load();
    }).catch(function(){showLogin()});
  }

  function load(){
    return api('/hub-admin').then(function(d){
      data=d;renderSettings();renderFilters();applyFilters();
    }).catch(function(e){ if(e.status===401||e.status===403)showLogin('Administrator or game-management access is required.'); else alert(e.message); });
  }

  function renderSettings(){
    var s=data.settings;
    el.sBrand.value=s.brand;el.sHeadline.value=s.headline;el.sSub.value=s.subheading||'';
    el.sAnnounce.value=s.announcement||'';el.sAccent.value=s.accent;el.sSports.checked=s.showSports!==false;
  }

  function renderFilters(){
    clear(el.fCategory);el.fCategory.appendChild(new Option('All categories',''));
    data.categories.forEach(function(c){el.fCategory.appendChild(new Option(c.name+' ('+c.enabled+'/'+c.total+')',c.name))});
    clear(el.fVendor);el.fVendor.appendChild(new Option('All providers',''));
    data.vendors.forEach(function(v){el.fVendor.appendChild(new Option(v.name+' ('+v.enabled+'/'+v.total+')',v.code))});
    renderStats();
  }

  function renderStats(){
    clear(el.stats);
    var total=data.games.length, on=data.games.filter(function(g){return g.enabled}).length,
        hot=data.games.filter(function(g){return g.featured}).length;
    [['Games',total.toLocaleString()],['Enabled',on.toLocaleString()],['Disabled',(total-on).toLocaleString()],['Featured',hot.toLocaleString()]].forEach(function(p){
      var d=makeElement('div','stat');d.appendChild(makeElement('strong','',p[1]));d.appendChild(makeElement('span','',p[0]));el.stats.appendChild(d);
    });
    (data.categories||[]).forEach(function(c){
      var d=makeElement('div','stat');d.appendChild(makeElement('strong','',c.enabled+' / '+c.total));d.appendChild(makeElement('span','',c.name));el.stats.appendChild(d);
    });
  }

  function applyFilters(){
    var q=el.q.value.trim().toLowerCase(), cat=el.fCategory.value, vendor=el.fVendor.value, st=el.fStatus.value;
    filtered=data.games.filter(function(g){
      if(cat&&g.category!==cat)return false;
      if(vendor&&g.vendor!==vendor)return false;
      if(st==='on'&&!g.enabled)return false;
      if(st==='off'&&g.enabled)return false;
      if(st==='hot'&&!g.featured)return false;
      if(q&&(g.name.toLowerCase().indexOf(q)<0&&(g.vendorName||'').toLowerCase().indexOf(q)<0&&g.id.toLowerCase().indexOf(q)<0))return false;
      return true;
    });
    page=0;renderRows();
  }

  function renderRows(){
    clear(el.rows);
    var start=page*PAGE, slice=filtered.slice(start,start+PAGE);
    var frag=document.createDocumentFragment();
    slice.forEach(function(g){frag.appendChild(row(g))});
    el.rows.appendChild(frag);
    var pages=Math.max(1,Math.ceil(filtered.length/PAGE));
    text(el.pageInfo,'Page '+(page+1)+' of '+pages+' · '+filtered.length+' games');
    el.prev.disabled=page===0;el.next.disabled=page+1>=pages;
  }

  function row(g){
    var tr=document.createElement('tr');

    var c1=makeElement('td');var wrap=makeElement('div','gcell');
    var img=document.createElement('img');img.loading='lazy';img.src=g.image||'';img.alt='';
    var nm=makeElement('div');nm.appendChild(makeElement('div','gname',g.name));nm.appendChild(makeElement('div','muted',g.id));
    nm.appendChild(makeElement('div','muted','Practice · '+g.practice));
    wrap.appendChild(img);wrap.appendChild(nm);c1.appendChild(wrap);tr.appendChild(c1);

    tr.appendChild(makeElement('td','',g.vendorName||g.vendor));

    var cCat=makeElement('td');var selCat=document.createElement('select');
    ['', ...data.categories.map(function(c){return c.name})].forEach(function(name){
      selCat.appendChild(new Option(name===''?'(default '+g.category+')':name,name));
    });
    selCat.value=g.category;cCat.appendChild(selCat);tr.appendChild(cCat);

    var cOn=makeElement('td');var onEl=document.createElement('input');onEl.type='checkbox';onEl.checked=!!g.enabled;cOn.appendChild(onEl);tr.appendChild(cOn);
    var cHot=makeElement('td');var hotEl=document.createElement('input');hotEl.type='checkbox';hotEl.checked=!!g.featured;cHot.appendChild(hotEl);tr.appendChild(cHot);

    var cPos=makeElement('td');var posEl=document.createElement('input');posEl.type='number';posEl.value=g.position;cPos.appendChild(posEl);tr.appendChild(cPos);
    var cTitle=makeElement('td');var titleEl=document.createElement('input');titleEl.type='text';titleEl.value=g.name;cTitle.appendChild(titleEl);tr.appendChild(cTitle);

    tr.appendChild(makeElement('td','',g.plays||0));

    var cAct=makeElement('td');
    var save=makeElement('button','btn btn--small','Save');save.type='button';
    var reset=makeElement('button','btn btn--small btn--ghost','Reset');reset.type='button';reset.style.marginLeft='6px';
    save.addEventListener('click',function(){
      save.disabled=true;
      api('/hub-admin/game',{
        id:g.id,enabled:onEl.checked,featured:hotEl.checked,position:Number(posEl.value),
        title:titleEl.value.trim()||g.name,category:selCat.value||''
      }).then(function(){return load()}).catch(function(e){save.disabled=false;alert(e.message)});
    });
    reset.addEventListener('click',function(){
      api('/hub-admin/reset',{id:g.id}).then(function(){return load()}).catch(function(e){alert(e.message)});
    });
    cAct.appendChild(save);cAct.appendChild(reset);tr.appendChild(cAct);
    return tr;
  }

  el.loginForm.addEventListener('submit',function(ev){
    ev.preventDefault();el.loginError.hidden=true;
    api('/login',{username:el.loginUser.value.trim(),password:el.loginPass.value}).then(function(){
      el.loginPass.value='';boot();
    }).catch(function(e){el.loginError.textContent=e.message;el.loginError.hidden=false});
  });
  el.logout.addEventListener('click',function(){
    api('/logout',{}).then(function(){showLogin()});
  });
  [el.q,el.fCategory,el.fVendor,el.fStatus].forEach(function(n){
    n.addEventListener(n.type==='search'?'input':'change',applyFilters);
  });
  el.refresh.addEventListener('click',function(){load()});
  el.prev.addEventListener('click',function(){if(page>0){page--;renderRows()}});
  el.next.addEventListener('click',function(){if((page+1)*PAGE<filtered.length){page++;renderRows()}});

  el.saveSettings.addEventListener('click',function(){
    el.saveSettings.disabled=true;
    api('/hub-admin/settings',{
      brand:el.sBrand.value,headline:el.sHeadline.value,subheading:el.sSub.value,
      announcement:el.sAnnounce.value,accent:el.sAccent.value.trim(),showSports:el.sSports.checked
    }).then(function(){return load()}).then(function(){
      el.settingsMsg.textContent='Saved';el.settingsMsg.hidden=false;
      setTimeout(function(){el.settingsMsg.hidden=true},2500);
    }).catch(function(e){alert(e.message)}).finally(function(){el.saveSettings.disabled=false});
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-bulk]'),function(btn){
    btn.addEventListener('click',function(){
      var action=btn.getAttribute('data-bulk');
      var scope={};
      if(el.fCategory.value)scope.category=el.fCategory.value;
      if(el.fVendor.value)scope.vendor=el.fVendor.value;
      btn.disabled=true;text(el.bulkMsg,'Working…');
      api('/hub-admin/bulk',{action:action,scope:scope}).then(function(r){
        text(el.bulkMsg,r.changed+' games updated.');
        return load();
      }).catch(function(e){text(el.bulkMsg,e.message)}).finally(function(){btn.disabled=false});
    });
  });
  el.resetAll.addEventListener('click',function(){
    if(!confirm('Reset every game override and hub setting to the shipped defaults?'))return;
    api('/hub-admin/reset',{}).then(function(){text(el.bulkMsg,'Overrides cleared.');return load()}).catch(function(e){text(el.bulkMsg,e.message)});
  });

  boot();
})();
