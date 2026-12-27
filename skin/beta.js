const wdInitialFlags=new Map();
document.addEventListener('DOMContentLoaded',()=>{
 const rc=window.rcmail;
 if(!rc?.env.wd_labels||!rc.add_message_row)return;
 const orig=rc.add_message_row;
 rc.add_message_row=function(uid,cols,f,...rest){
   wdInitialFlags.set(String(uid),new Set(Object.keys(f).filter(k=>/^wd_/i.test(k)&&f[k]).map(k=>k.toUpperCase())));
   return orig.call(this,uid,cols,f,...rest)
 };
});
window.addEventListener('load',()=>{
 const rc=window.rcmail;
 if(!rc?.env.wd_labels)return;
 const $=(s,p=document)=>p.querySelector(s),all=(s,p=document)=>Array.from(p.querySelectorAll(s));
 const el=(type,cls='',txt='')=>{let e=document.createElement(type);e.className=cls;e.textContent=txt;return e};
 const button=(txt,fn,cls='',title=txt)=>{
   const b=el('button',cls,txt);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b
 };
 const dot=t=>{let e=el('i','wt-dot');e.style.backgroundColor=t[1];return e};
 
 const manage='./?_task=settings&_wdtags=1';
 let tags=rc.env.wd_labels,seq=0;
 const pending=new Map(),counts={},flags=wdInitialFlags;
 const list=rc.message_list,side=$('#folderlist-content'),params=new URLSearchParams(location.search);
 const entries=()=>Object.entries(tags);
 function request(data,done){
   const n=++seq;
   pending.set(n,done);
   rc.http_post('plugin.wdLabels',{_seq:n,_data:JSON.stringify(data)},data.op==='count'?null:rc.set_busy(true,'loading'));
   setTimeout(()=>pending.delete(n),30000);
 }
 rc.addEventListener('plugin.wdResult',res=>{
   const done=pending.get(res.seq);pending.delete(res.seq);
   if(!done)return;
   if(!res.ok){rc.display_message(wdT('labels_save_failed'),'error');return}
   if(res.tags){
     tags=rc.env.wd_labels=res.tags;
     rc.triggerEvent('wd-label-change',{tags})
   }
   done(res)
 });
 function modal(title){
   document.querySelector('dialog.wt[open]')?.close();
   const d=el('dialog','wt'),h=el('header','',title);
   h.append(button('×',()=>d.close(),'',wdT('close')));d.append(h);
   d.setAttribute('aria-label',title);
   d.onclose=()=>d.remove();
   d.onclick=e=>{if(e.target===d&&!(e.clientX>=d.offsetLeft&&e.clientX<=d.offsetLeft+d.offsetWidth&&e.clientY>=d.offsetTop&&e.clientY<=d.offsetTop+d.offsetHeight))d.close()};
   document.body.append(d);d.showModal();return d
 }
 function edit(id){
   const t=tags[id]||['','#155bd4',false],d=modal(id?wdT('edit_label'):wdT('new_label'));
   const name=el('input'),color=el('input'),hidden=el('input'),label=el('label','',wdT('hide_in_list'));
   name.value=t[0];name.maxLength=40;name.placeholder=wdT('name');name.setAttribute('aria-label',wdT('label_name'));
   color.type='color';color.value=t[1];color.setAttribute('aria-label',wdT('label_color'));
   hidden.type='checkbox';hidden.checked=t[2];label.prepend(hidden);
   const save=button(wdT('save'),()=>{
     const value=name.value.trim();
     if(!value||/[<>]/.test(value)||entries().some(([k,a])=>k!==id&&a[0].toLowerCase()===value.toLowerCase())){
       name.setCustomValidity(wdT('unique_name'));name.reportValidity();return
     }
     request({op:id?'edit':'create',id,name:value,color:color.value,hidden:hidden.checked},()=>{d.close();render()})
   },'wt-primary');
   name.oninput=()=>name.setCustomValidity('');
   name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save.click()}};
   const row=el('div','wt-row');row.append(color,name);d.append(row,label,save);
   if(id)d.append(deleteLabelButton(id,d))
   name.focus()
 }
 function deleteLabelButton(id,d){
   return button(wdT('delete_label'),()=>{
     if(!d.open||!tags[id])return;
     if(confirm(wdT('delete_label_confirm',{name:tags[id][0]})))
       request({op:'delete',id},()=>{d.close();render()})
   },'wt-danger')
 }
 function options(id){
   const d=modal(tags[id][0]),t=tags[id];
   for(const action of [wdT('change_color'),wdT('rename')])d.append(button(action,()=>edit(id)));
   d.append(button(t[2]?wdT('show_in_list'):wdT('hide_in_list'),()=>request({op:'edit',id,name:t[0],color:t[1],hidden:!t[2]},()=>{d.close();render()})),
     deleteLabelButton(id,d))
 }
 let manager,tree;
 function drawTags(target,settings){
   target.replaceChildren();
   for(const [id,t] of entries()){
     if(!settings&&t[2])continue;
     const row=el('div','wt-row'),b=button(t[0],()=>settings?edit(id):filter(id),'wt-name');
     b.prepend(dot(t));row.append(b);
     if(settings&&t[2])row.append(el('small','',wdT('hidden')));
     if(!settings){
       const n=el('small','',counts[id]||'');n.dataset.count=id;row.append(n);
       if(rc.env.search_filter==='KEYWORD '+id)row.classList.add('wt-current')
     }
     row.append(button('⋯',()=>options(id),'wt-more',wdT('label_menu',{name:t[0]})));target.append(row)
   }
   if(!target.children.length)target.append(el('small','',wdT('no_labels')))
 }
 function render(){
   if(tree)drawTags(tree,false);
   if(manager)drawTags(manager,true);
   if(list)for(const uid of Object.keys(list.rows))paint(uid);
 }
 const settings=$('#settings-menu');
 const blockURL='./?_task=settings&_wdblock=1';
 let afterBlock;
 function block(op,value,done,history=false,skip){
   if(rc.busy)return;
   afterBlock=done;
   rc.http_post('plugin.wdBlock',{_op:op,_value:value,_history:history?'1':'0',_skip:skip??(rc.env.mailbox==='INBOX'?rc.env.uid||'':'')},rc.set_busy(true,'loading'))
 }
 rc.addEventListener('plugin.wdBlockResult',res=>{
   if(!res.ok){
      afterBlock = null;
      const status = document.querySelector('.wb-total');
      if (status) status.textContent = wdT('block_list_failed');
rc.display_message(wdT('block_update_failed',{stage:res.stage}),'error');return}
   afterBlock?.(res);afterBlock=null
 });
 function confirmBlock(anchor,value,done,target){
   const pop=el('div','wt wt-picker wb-confirm'),domain=!value.includes('@');
   pop.popover='auto';
   pop.append(el('strong','',domain?wdT('block_domain_q'):wdT('block_address_q')),el('p','',value),
     el('p','',domain?wdT('block_domain_help'):wdT('block_address_help')));
   const past=el('input');past.type='checkbox';
   const label=el('label','',wdT('move_past'));label.prepend(past);pop.append(label);
   pop.append(button(target||anchor.classList.contains('wb-action')?wdT('spam_and_block'):wdT('block'),()=>block('add',value,res=>{pop.hidePopover();done(res);if(res.history)rc.display_message(res.history,'notice')},past.checked,target?.skip),'wt-primary'),button(wdT('cancel'),()=>pop.hidePopover()));
   document.body.append(pop);pop.showPopover();
   const r=anchor.getBoundingClientRect();
   pop.style.left=Math.max(6,Math.min(innerWidth-pop.offsetWidth-6,r.left))+'px';
   pop.style.top=Math.max(6,Math.min(innerHeight-pop.offsetHeight-6,r.bottom+5))+'px';
   pop.ontoggle=()=>{if(!pop.matches(':popover-open'))pop.remove()}
 }
 if(settings){
   const li=el('li','wb-nav'),a=el('a','',wdT('blocklist'));a.href=blockURL;li.append(a);settings.append(li);
   if(params.has('_wdblock')){
     all('.selected',settings).forEach(n=>n.classList.remove('selected'));li.classList.add('selected');
     const mid=$('#layout-list'),panel=$('.scroller',mid);
     $('.header-title',mid).textContent=wdT('blocklist');
     for(const child of panel.children)child.style.setProperty('display','none','important');
     const box=el('div','wb-box'),q=el('input'),add=el('input'),rows=el('div'),form=el('form');
     add.placeholder=wdT('address_or_domain');add.required=true;add.maxLength=254;
     q.placeholder=wdT('search_list');q.type='search';
     for(const x of [add,q]){x.setAttribute('aria-label',x.placeholder);x.autocapitalize='none'}
     const save=el('button','',wdT('add'));form.append(add,save);
     const state = el('strong'), controls = el('div'), info = el('p');
      state.setAttribute('role', 'status');
      controls.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap';
      info.style.margin = '8px 0 14px';
      box.append(controls, info, form, q);
      panel.append(box);
     const result=el('section','wb-results'),total=el('div','wb-total',wdT('loading'));
     total.setAttribute('role','status');result.append(total,rows);
     const wrapper=$('#layout-content .iframe-wrapper');
     function placeResults(){
       const host=wrapper?.offsetWidth&&document.documentElement.matches('.layout-large,.layout-normal')?wrapper:box;
       if(result.parentElement!==host)host.append(result)
     }
     if(wrapper){
       $('iframe',wrapper)?.setAttribute('hidden','');
       new ResizeObserver(placeResults).observe(wrapper)
     }
     placeResults();
     let items={};
     let category = 0;
      const names = [wdT('block_all'), wdT('block_addresses'), wdT('block_domains')];
      const tabs = el('div', 'wb-tabs');
      tabs.setAttribute('role', 'group');
      tabs.setAttribute('aria-label', wdT('block_type'));
      const counters = names.map((name, index) => {
        const tab = el('button', '', name + ' ');
        const count = el('span');
        tab.type = 'button';
        tab.append(count);
        tab.onclick = () => {
          category = index;
          draw();
          result.scrollTop = 0;
        };
        tabs.append(tab);
        return count;
      });
      function draw() {
        const term = q.value.trim().toLowerCase();
        const filtered = Object.entries(items).filter(([value]) => value.includes(term));
        const groups = [filtered, [], []];
        for (const entry of filtered) groups[entry[0].includes('@') ? 1 : 2].push(entry);
        const matches = groups[category];
        total.removeAttribute('role');
        if (tabs.parentNode !== total) total.replaceChildren(tabs);
        counters.forEach((counter, index) => {
          counter.textContent = groups[index].length;
          counter.parentNode.setAttribute('aria-pressed', String(index === category));
        });
        const fragment=document.createDocumentFragment();
       for(const [v,date] of matches){
         const row=el('div','wb-row');
         row.append(el('strong','',v),el('small','',(v.includes('@')?wdT('address'):wdT('domain'))+' · '+(document.documentElement.lang.startsWith('ru')?date.split('-').reverse().join('.'):date)),button('',()=>block('remove',v,refresh),'wb-unlock',wdT('unblock',{value:v})));
         fragment.append(row)
       }
       if(!matches.length)fragment.append(el('p','',term?wdT('no_matches'):wdT('list_empty')));
       rows.replaceChildren(fragment)
     }
     function refresh(res) {
        items = res.items;
        draw();
        const count = Object.keys(items).length;
        const active = res.enabledCount;
        state.textContent = !count ? wdT('no_blocks') :
          !active ? wdT('blocking_off') :
          active === count ? wdT('blocking_on') :
          wdT('enabled_count',{active:active,count:count});
        state.style.color = !count ? 'inherit' : active === count ? '#08784c' : '#aa4900';
        controls.replaceChildren(state);
        info.textContent = !res.canEnable ? wdT('check_filters') :
          !count ? wdT('add_to_spam') :
          active ? wdT('rules_to_spam') :
          wdT('rules_paused');
        add.disabled = save.disabled = res.inactive || (count > 0 && !active);
        if (count && res.canEnable) {
          for (const enable of active && active < count ? [true, false] : [!active]) {
            const toggle = el('button', '', enable ? wdT('enable') : wdT('disable'));
            toggle.type = 'button';
            toggle.onclick = () => {
              const prompt = enable ? wdT('enable_all_q') : wdT('disable_all_q');
              const dialog = el('dialog', 'wb-confirm-toggle');
              dialog.style.cssText = 'margin:auto;width:min(360px,92vw);padding:20px;border:1px solid var(--line);border-radius:16px;background:white;color:#20324c;box-shadow:0 12px 48px #10274633';
              const cancel = el('button', '', wdT('cancel'));
              const confirm = el('button', '', toggle.textContent);
              cancel.style.cssText = confirm.style.cssText = 'padding:9px 16px;border:0;border-radius:12px;background:#edf3ff;color:#1858b2;cursor:pointer;margin-right:8px';
              confirm.style.background = 'var(--blue)';
              confirm.style.color = 'white';
              cancel.onclick = () => dialog.close();
              confirm.onclick = () => {
                dialog.close();
                block(enable ? 'enable' : 'disable', '', refresh);
              };
              dialog.onclose = () => dialog.remove();
              const title = el('strong', '', wdT('blocklist'));
              dialog.setAttribute('aria-label', title.textContent);
              dialog.append(title, el('p', '', prompt), cancel, confirm);
              document.body.append(dialog);
              dialog.showModal();
              cancel.focus();
            };
            controls.append(toggle);
          }
        }
        if (res.op === 'add' || res.op === 'remove')
          rc.display_message(res.op === 'add' ? wdT('added_block') : wdT('unblocked'), 'confirmation');
      }
      form.onsubmit=e=>{e.preventDefault();const v=add.value.trim().toLowerCase();if(!/^(?:[^@ ]+@)?[a-z0-9.-]+[.][a-z]{2,}$/.test(v)){rc.display_message(wdT('invalid_block'),'error');return}confirmBlock(save,v,res=>{add.value=q.value='';refresh(res)})};
     q.oninput=draw;
     if(!document.documentElement.matches('.layout-large'))window.UI?.show_list();
     block('list','',refresh)
   }
 }

 if(settings){
   const li=el('li','wt-nav'),a=el('a','',wdT('labels'));a.href=manage;li.append(a);settings.append(li);
   if(params.has('_wdtags')){
     all('.selected',settings).forEach(n=>n.classList.remove('selected'));li.classList.add('selected');
     const mid=$('#layout-list'),panel=$('.scroller',mid);
     $('.header-title',mid).textContent=wdT('labels');
     manager=el('div','wt-list');
     for(const child of panel.children)child.style.setProperty('display','none','important');
     panel.append(button(wdT('create_label'),()=>edit(),'wt-add'),manager);
     const help=el('div','wt-help');
     help.append(el('h3','',wdT('labels')),el('p','',wdT('labels_help1')),el('p','',wdT('labels_help2')));
     const wrapper=$('#layout-content .iframe-wrapper');if(wrapper){$('iframe',wrapper)?.setAttribute('hidden','');wrapper.append(help)}
     render();if(!document.documentElement.matches('.layout-large'))window.UI?.show_list()
   }
 }
 if(rc.env.action==='folders'&&params.has('_wdnew'))rc.command('create-folder');
 if(rc.env.task==='settings'){
   for(const link of all('a[href*="webdoka_modern/"]')){
     const block=link.closest('.skinselection,td,div');
     if(!block)continue;
     for(const e of all('strong,b,span,small,div',block)){
       if(e.childElementCount)continue;
       if(e.textContent.trim()==='Webdoka Light')e.textContent='Webdoka Modern';
       if(/^(Версия|Version) 1\.0$/.test(e.textContent.trim()))e.textContent=wdT('version')
     }
     link.href=link.href.replace('credits.html','beta-credits.html')
   }
 }
 const bound=new WeakSet();
 function sieve(){
   for(const sel of all('select[name^="_action_type"],select[id^="action_type"]')){
     if(!sel.querySelector('option[value="addflag"]')||bound.has(sel))continue;
     bound.add(sel);
     if(!sel.querySelector('option[value=wdtag]'))sel.add(new Option(wdT('add_label_action'),'wdtag'));
     sel.addEventListener('change',()=>{
       if(sel.value!=='wdtag')return;
       sel.value='addflag';
       const box=document.getElementById('action_flags'+sel.id.match(/\d+$/)?.[0]);
       if(box)box.classList.add('wt-choosing')
     },true)
   }
   for(const area of all('textarea[id^=action_flags_flag]')){
     const box=area.parentElement;
     if($('.wt-sieve',box))continue;
     const base=$('input[type=checkbox]',box);if(!base)continue;
     const group=el('div','wt-sieve');group.append(el('strong','',wdT('labels')));
     for(const [id,t] of entries()){
       const label=el('label','',t[0]),input=el('input');input.type='checkbox';input.name=base.name;input.value=id;
       for(const old of all('input[type=text]',box))if(old.value.toUpperCase()===id){input.checked=true;old.value=''}
       label.prepend(input,dot(t));group.append(label)
     }
     box.prepend(group)
   }
 }
 if(rc.env.action?.startsWith('plugin.managesieve')){
   sieve();new MutationObserver(sieve).observe(document.body,{childList:true,subtree:true})
 }
 if(rc.env.task!=='mail')return;
 if(window!==top){
   for(const date of all('.header-summary .text-nowrap')){
     if(date.previousSibling?.nodeType===3)date.previousSibling.remove();
     date.remove()
   }
   for(const a of all('#message-header a[href^="mailto:"],#message-headers a[href^="mailto:"]')){
     const row=a.closest('tr'),type=row?.querySelector('td,th')?.textContent.trim().replace(':','').toLowerCase();
     const key=(!row?'from':null)||({от:'from',from:'from',кому:'to',to:'to'})[type];if(!key)continue;
     let addr;try{addr=decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0])}catch{continue}
     if(!/^[^\s<>@]+@[^\s<>@]+$/.test(addr))continue;
     const find=button('',()=>parent.postMessage({wdFind:key,addr},location.origin),'wt-find',wdT('all_mail_with',{addr:addr}));
     a.after(find);
     if(key==='from'&&(row||/^\s*(От|From)\b/i.test(a.closest('.header-summary')?.textContent||'')||/^От\s/i.test(a.closest('.header-summary')?.textContent||''))){
       const make=(v,icon,title)=>button(icon,e=>{
         const uid=String(rc.env.uid||params.get('_uid')),box=rc.env.mailbox||params.get('_mbox');
         confirmBlock(e.currentTarget,v,res=>{
           parent.postMessage({wdBlocked:true,uid,box,history:!!res.history},location.origin)
         })
       },'wt-find wb-action',title+v);
       const domain=addr.split('@')[1];
       const addressButton=make(addr,'',wdT('block_address',{value:''}));
       addressButton.dataset.sender=addr;
       find.after(addressButton,make(domain,'',wdT('block_domain',{value:''})))
     }
   }
   return
 }
 if(!list||!side)return;
  // The server already moved older matches. Never preview a stale neighbour.
  function moveBlocked(id, history) {
    if (!history) return rc.move_messages('Junk', null, [id]);
    const box = rc.env.mailbox, search = rc.env.search_request;
    const cleanup = () => {
      clearTimeout(timer);
      rc.removeEventListener('responseaftermove', refresh);
    };
    const refresh = () => {
      cleanup();
      if (rc.env.mailbox === box && rc.env.search_request === search)
        rc.list_mailbox(box, rc.env.current_page || 1);
    };
    const timer = setTimeout(cleanup, 30000);
    rc.addEventListener('responseaftermove', refresh);
    const next = rc.env.display_next;
    try {
      rc.env.display_next = false;
      rc.move_messages('Junk', null, [id]);
    } finally {
      rc.env.display_next = next;
    }
  }
 window.addEventListener('message',e=>{
   if(e.origin!==location.origin||e.source!==$('#messagecontframe')?.contentWindow||e.data?.wdBlocked!==true)return;
   const uid=String(list.get_single_selection()),box=e.data.box;
   if(!rc.busy&&box!=='Junk'&&((uid===e.data.uid&&box===rc.env.mailbox)||uid===e.data.uid+'-'+box)){
     moveBlocked(uid,e.data.history)
   }else rc.display_message(wdT('rule_saved_not_moved'),'notice')
 });
 document.addEventListener('wd-list-block',e=>{
   const {anchor,value,id,box,uid}=e.detail;
   confirmBlock(anchor,value,res=>{
     if(box==='Junk')return;
     if(!rc.busy && !rc.select_all_mode && String(list.get_single_selection())===id &&
       (id===uid+'-'+box || (id===uid && rc.env.mailbox===box)))moveBlocked(id,res.history);
     else rc.display_message(wdT('rule_saved_not_moved'),'notice')
   },{skip:box==='INBOX'?uid:''})
 });
 const input=$('#mailsearchform');
 function prepare(q){
   if(input)input.value=q;
   rc.reset_search_filter();rc.set_searchscope('all');
   if(rc.gui_objects.search_interval)rc.gui_objects.search_interval.value='';
   if(document.documentElement.matches('.layout-phone,.layout-small'))window.UI.show_list()
 }
 window.addEventListener('message',e=>{
   if(e.origin!==location.origin||e.source!==$('#messagecontframe')?.contentWindow||!['from','to'].includes(e.data?.wdFind)||typeof e.data.addr!=='string')return;
   const q = e.data.addr;
   prepare(q);
   const scope = document.querySelector('#s_scope');
   if (scope) {
     scope.value = 'all';
     scope.dispatchEvent(new Event('change'));
   }
   rc.qsearch(q)
 });
 function filter(id){
   prepare('');rc.filter_mailbox('KEYWORD '+id)
 }
 const folder=$('[data-popup="mailboxoptions-menu"]'),refresh=$('#messagelist-header .refresh');
 if(folder&&refresh){
   const anchor=document.createComment('folder');folder.before(anchor);
   const dots=el('span','wt-dots');
   dots.setAttribute('aria-hidden','true');
   dots.innerHTML='<svg width="20" height="18" viewBox="0 0 20 18" fill="currentColor"><circle cx="4" cy="9" r="2"/><circle cx="10" cy="9" r="2"/><circle cx="16" cy="9" r="2"/></svg>';
   folder.prepend(dots);
   const reposition=()=>{
     if(innerWidth>=1050){refresh.after(folder);folder.classList.add('wt-folder')}
     else{anchor.after(folder);folder.classList.remove('wt-folder')}
   };
   folder.title=wdT('folder_actions');$('.inner',folder).textContent=wdT('folder');
   reposition();matchMedia('(min-width:1050px)').addEventListener('change',reposition);
   $('#mailboxoptions-menu a.folders')?.closest('li')?.remove()
 }
 const add=el('a','wt-add',wdT('add_folder'));add.href=rc.url('settings/folders',{_wdnew:1});
 const details=el('details','wt-tree'),summary=el('summary','',wdT('labels'));
 tree=el('div','wt-list');
 summary.append(button('＋',e=>{e.preventDefault();edit()},'',wdT('create_label_short')));
 details.append(summary,tree);side.append(add,details);
 const key='wdLabels:'+rc.env.username;
 details.open=localStorage.getItem(key)!=='0';
 details.ontoggle=()=>{localStorage.setItem(key,details.open?'1':'0');countVisible()};
 let stale=true,counting=false;
 function countVisible(){
   if(counting||!details.open||!details.offsetWidth||details.getBoundingClientRect().top>side.getBoundingClientRect().bottom)return;
   const id=stale&&entries().find(([k,t])=>!t[2])?.[0];
   if(!id)return;
   stale=false;counting=true;
   request({op:'count',id},r=>{
     counting=false;Object.assign(counts,r.counts);
     for(const n of all('[data-count]',tree))n.textContent=counts[n.dataset.count]||'';
     countVisible()
   })
 }
 new IntersectionObserver(countVisible).observe(details);
 function paint(uid){
   const row=list.rows[uid]?.obj;if(!row)return;
   const subject=$('span.subject a,td.subject a',row);if(!subject)return;
   all('.wt-chip',row).forEach(n=>n.remove());
   for(const [id,t] of entries())if(flags.get(String(uid))?.has(id)){
     const chip=el('span','wt-chip',t[0]);chip.style.setProperty('--tag',t[1]);chip.title=t[0];subject.before(chip)
   }
 }
 document.addEventListener('wd-bulk-labels',e=>assign({currentTarget:e.detail,detail:1}));
 let activeLabels;
 function assign(event){
   if(activeLabels){activeLabels.close();return}
   const selected=list.get_selection().map(String);
   if(!selected.length||selected.includes('*')||selected.length>1000){rc.display_message(wdT('select_up_to_1000'),'notice');return}
   const anchor=event.currentTarget;
   const d=el('div','wt wt-picker');
   // Native light-dismiss runs before the trigger click and would reopen the picker.
   d.popover='manual';d.role='group';d.setAttribute('aria-label',wdT('labels'));
   const listeners=new AbortController();
   const capture={capture:true,signal:listeners.signal};
   const reader=$('#messagecontframe');
   d.close=()=>{
     if(activeLabels!==d)return;
     activeLabels=null;
     listeners.abort();
     anchor.setAttribute('aria-expanded','false');
     d.hidePopover();
     d.remove();
   };
   function escape(e){
     if(e.key!=='Escape')return;
     e.preventDefault();e.stopPropagation();
     d.close();anchor.focus({preventScroll:true})
   }
   function outside(e){
     if(!d.contains(e.target)&&!e.target.closest?.('.wt-tool,.wd-bulk [data-action="labels"]'))d.close()
   }
   function position(){
     const rect=anchor.getBoundingClientRect();
     const above=rect.top-14,below=innerHeight-rect.bottom-14;
     const up=above>below;
     d.style.maxHeight=Math.max(80,up?above:below)+'px';
     d.style.left=Math.max(8,Math.min(innerWidth-d.offsetWidth-8,rect.right-d.offsetWidth))+'px';
     d.style.top=(up?rect.top-6-d.offsetHeight:rect.bottom+6)+'px'
   }
   const rows=selected.map(uid=>{
     const idx=uid.indexOf('-');return idx<0?[rc.env.mailbox,uid]:[uid.slice(idx+1),uid.slice(0,idx)]
   });
   for(const [id,t] of entries()){
     const label=el('label'),check=el('input');check.type='checkbox';
     const n=selected.filter(u=>flags.get(u)?.has(id)).length;
     check.checked=n===selected.length;check.indeterminate=n>0&&!check.checked;
     check.onchange=()=>{
       const on=check.checked;check.disabled=true;
       request({op:'mark',rows,on,id},()=>{
         check.disabled=false;
         selected.forEach(u=>{
           if(!flags.has(u))flags.set(u,new Set());
           flags.get(u)[on?'add':'delete'](id);paint(u)
         });
         stale=true;countVisible();
         if(!on&&rc.env.search_filter==='KEYWORD '+id){d.close();filter(id)}
       })
     };
     label.append(check,dot(t),document.createTextNode(t[0]));d.append(label)
   }
   const link=el('a','wt-add',wdT('manage_labels'));link.href=manage;
   d.append(button(wdT('create_label'),()=>{d.close();edit()}),link);
   document.body.append(d);d.showPopover();position();
   anchor.setAttribute('aria-expanded','true');
   activeLabels=d;
   window.addEventListener('resize',position,capture);
   document.addEventListener('pointerdown',outside,capture);
   document.addEventListener('click',outside,capture);
   document.addEventListener('keydown',escape,capture);
   reader?.contentDocument?.addEventListener('pointerdown',d.close,capture);
   reader?.contentDocument?.addEventListener('keydown',escape,capture);
   reader?.addEventListener('load',d.close,capture);
   if(!event.detail)d.querySelector('input,button')?.focus()
 }
 const tools=[];
 function tool(cls){
   const b=button('',assign,cls,wdT('labels'));b.setAttribute('aria-expanded','false');b.append(el('i','',''),el('span','',wdT('labels')));tools.push(b);return b
 }
 const more=$('#layout-content .header a.more'),lower=$('.wda-more');
 if(more){
   const b=tool('wt-tool wt-desktop');
   if(more.parentElement.tagName==='LI'){
     const item=el('li','wt-item');item.append(b);more.parentElement.before(item)
   }else more.before(b)
 }
 $('#layout-content .header .toolbar-menu-button')?.before(tool('wt-tool wt-phone'));
 if(lower)lower.before(tool('wt-tool'));
 const search=$('#layout-list .searchbar');
 if(search)search.append(tool('wt-tool wt-multi'));
 const active=el('button','wt-active');active.type='button';const nativeReset=rc.reset_search_filter;
 rc.reset_search_filter=function(...args){
   if(/^KEYWORD WD_/i.test(this.env.search_filter||'')){
     this.env.search_filter='ALL';
     active.hidden=true;
     active.textContent='';
     tree.querySelectorAll('.wt-current').forEach(row=>row.classList.remove('wt-current'));
   }
   return nativeReset.apply(this,args)
 };
 let resetTimer;
 active.onclick=()=>{
   const key=rc.env.search_filter,box=rc.env.mailbox;
   clearTimeout(resetTimer);
   const reset=()=>{
     if(key!==rc.env.search_filter||box!==rc.env.mailbox)return;
     if(rc.busy){resetTimer=setTimeout(reset,60);return}
     const reload=!rc.env.search_request&&!rc.env.qsearch;
     rc.command('reset-search');
     if(reload)rc.list_mailbox(box,1)
   };
   reset()
 };
 search?.after(active);
 function sync(){
   const n=list.get_selection().length;
   for(const b of tools){
     b.disabled=!n;
     if(b.classList.contains('wt-multi'))b.hidden=n<2
   }
   const t=tags[(rc.env.search_filter||'').replace(/^KEYWORD /,'')];
   active.hidden=!t;active.textContent=t?t[0]+'  ×':'';
 }
 list.addEventListener('select',sync);rc.addEventListener('listupdate',()=>{sync();render()});
 window.addEventListener('resize',sync);
 rc.addEventListener('insertrow',o=>requestAnimationFrame(()=>paint(o.uid)));
 render();sync()
});

window.addEventListener('load',()=>{
  // Roundcube disables the current task, but Folders has its own navigation item.
  const settings = document.querySelector('#taskmenu a.settings[href]');
  if (settings && window.rcmail?.env.task === 'settings' && rcmail.env.action === 'folders') {
    settings.classList.remove('selected', 'disabled');
    for (const attr of ['onclick', 'aria-disabled', 'aria-current', 'tabindex', 'role']) {
      settings.removeAttribute(attr);
    }
  }
 for(const a of document.querySelectorAll('#taskmenu a:is(.mail,.contacts,.addressbook,.wd-folders)')){
   const name=a.querySelector('.inner')?.textContent.trim();
   if(name){a.title=name;a.setAttribute('aria-label',name)}
 }
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,nav=document.querySelector('#layout-content .content-frame-navigation');
 if(!nav||rc?.env.task!=='mail'||window!==top)return;
 const group=nav.querySelector('.buttons');
 const source=key=>document.querySelector('#toolbar-menu a.'+key+',#mailtoolbar a.'+key);
 const junk=source('junk'),ham=source('notjunk');
 if(!group||!junk)return;
 const b=document.createElement('a'),caption=document.createElement('span');
 b.href='#';b.role='button';caption.className='inner';b.append(caption);
 const target=()=>ham&&(rc.env.mailbox===rc.env.junk_mailbox||junk.classList.contains('hidden')||junk.style.display==='none')?ham:junk;
 function sync(){
   const del=group.querySelector('a.delete');
   if(!del)return;
   if(del.nextElementSibling!==b)del.after(b);
   const a=target(),disabled=a.classList.contains('disabled')||a.getAttribute('aria-disabled')==='true';
   b.className='button wd-phone-spam'+(disabled?' disabled':'');
   b.setAttribute('aria-disabled',String(disabled));
   b.title=caption.textContent=a===ham?wdT('not_spam'):wdT('spam');
   b.setAttribute('aria-label',b.title);
   b.classList.toggle('wd-ham',a===ham);
 }
 b.onclick=e=>{
   e.preventDefault();sync();
   if(!rc.busy&&!b.classList.contains('disabled')&&rc.message_list?.get_single_selection())target().click()
 };
 const observer=new MutationObserver(sync);
 observer.observe(group,{childList:true});
 for(const a of [junk,ham])if(a)observer.observe(a,{attributes:true,attributeFilter:['class','style','aria-disabled']});
 rc.message_list?.addEventListener('select',sync);sync()
});

window.addEventListener('load',()=>{
 const rc=window.rcmail;
 if(window!==top||rc?.env.task!=='mail'||!rc.message_list)return;
 const stack=document.createElement('div');
 stack.id='wd-confirmations';document.body.append(stack);
 rc.addEventListener('message',e=>{
   const node=e.object?.[0];
   if(e.type==='confirmation'&&node&&!node.querySelector('a,button,input'))stack.append(node)
 });
 const display=rc.display_message;
 rc.display_message=function(msg,type,timeout,key){
   const quick=type==='confirmation'&&!/<(?:a|button|input)\b/i.test(String(msg));
   return display.call(this,msg,type,quick?Math.min(timeout||1000,1000):timeout,key);
 };
});

// markasjunk already confirms classification. Silence only its follow-up move.
window.addEventListener('load',()=>{
 const rc=window.rcmail,$=window.jQuery;
 if(window!==top||!rc?.message_list||!rc.markasjunk_move||!$?.ajaxPrefilter)return;
 const move=rc.markasjunk_move;
 let spamMove=false;
 rc.markasjunk_move=function(box,...args){
   spamMove=!!box&&box===this.env.markasjunk_spam_mailbox;
   try{return move.call(this,box,...args)}finally{spamMove=false}
 };
 $.ajaxPrefilter('json',options=>{
   if(!spamMove||new URL(options.url,location.href).searchParams.get('_action')!=='move')return;
   const success=options.success;
   options.success=function(...args){
     const display=rc.display_message;
     rc.display_message=function(msg,type,...rest){
       if(type!=='confirmation')return display.call(this,msg,type,...rest)
     };
     try{return success.apply(this,args)}finally{rc.display_message=display}
   }
 })
});

// Advanced search uses Roundcube's message list, paging and multi-folder search.
window.addEventListener('load',()=>{
 const rc=window.rcmail,menu=document.querySelector('#searchmenu'),quick=document.querySelector('#mailsearchform');
 if(!rc?.message_list||!quick||!menu||window!==top)return;
 const bar=quick.closest('.searchbar'),toggle=bar?.querySelector('a.options');
 const type=menu.querySelector('#searchfilter'),scope=menu.querySelector('#s_scope');
 if(!toggle||!scope||!type)return;
 const attachment=Array.from(type.options).find(opt=>opt.value.includes('multipart/mixed'));
 const form=document.createElement('form');
 form.id='wd-find';form.autocomplete='off';
 form.innerHTML=`
 <label>${wdT('participant')}<input name="participant" placeholder="${wdT('participant_ph')}" maxlength="254" autocapitalize="off"></label>
 <label>${wdT('from')}<input name="sender" placeholder="${wdT('address_or_name')}" maxlength="160" autocapitalize="off"></label>
 <label>${wdT('to')}<input name="recipient" placeholder="${wdT('address_or_name')}" maxlength="160" autocapitalize="off"></label>
 <label>${wdT('subject')}<input name="subject" placeholder="${wdT('subject_words')}" maxlength="200"></label>
 <label>${wdT('contains')}<input name="words" placeholder="${wdT('body_words')}" maxlength="200"></label>
 <label>${wdT('excludes')}<input name="exclude" placeholder="${wdT('subject_or_body')}" maxlength="200"></label>
 <div class="wf-dates"><label>${wdT('since')}<input type="date" name="start" min="1000-01-01" max="9999-12-30"></label>
 <label>${wdT('until')}<input type="date" name="end" min="1000-01-01" max="9999-12-30"></label></div>
 <div class="wf-size" role="group" aria-label="${wdT('message_size')}"><span>${wdT('message_size')}</span>
 <input name="sizeMin" aria-label="${wdT('message_size')} · ${wdT('size_from')}" placeholder="${wdT('size_from')}" type="number" inputmode="decimal" min="0" step="any">
 <input name="sizeMax" aria-label="${wdT('message_size')} · ${wdT('size_to')}" placeholder="${wdT('size_to')}" type="number" inputmode="decimal" min="0" step="any">
 <select name="sizeUnit" aria-label="${wdT('size_unit')}"><option value="1048576">${wdT('mb')}</option><option value="1024">${wdT('kb')}</option></select></div>
 <label class="wf-check"><input type="checkbox" name="files">${wdT('with_attachments')}</label>
 <details id="wd-find-label"><summary>${wdT('labels_all')}</summary><div>${wdT('any_selected')}</div></details>
 <label class="wf-kind">${wdT('message_type')}</label><label class="wf-scope">${wdT('search_scope')}</label>
 <div class="wf-actions"><button type="reset">${wdT('reset')}</button><button type="submit">${wdT('find')}</button></div>`;
 const field=k=>form.elements.namedItem(k);
 const tag=form.querySelector('#wd-find-label');
 const selectedTags=()=>Array.from(tag.querySelectorAll('input:checked'),el=>el.value)
   .filter(id=>/^WD_[A-Z0-9_]+$/.test(id)&&rc.env.wd_labels?.[id]);
 const tagNames=ids=>ids.map(id=>rc.env.wd_labels[id][0]).join(', ');
 function updateTags(){
   tag.querySelector('summary').textContent=wdT('labels_summary',{names:tagNames(selectedTags())||wdT('all_messages')})
 }
 function loadTags(){
   const previous=new Set(selectedTags());
   tag.querySelectorAll('label').forEach(row=>row.remove());
   for(const [id,t] of Object.entries(rc.env.wd_labels||{})){
     if(!/^WD_[A-Z0-9_]+$/.test(id))continue;
     const row=document.createElement('label'),box=document.createElement('input'),dot=document.createElement('i');
     box.type='checkbox';box.value=id;box.checked=previous.has(id);
     dot.style.backgroundColor=t[1];row.append(box,dot,t[0]);tag.append(row)
   }
   tag.dispatchEvent(new Event('change',{bubbles:true}))
 }
 tag.addEventListener('change',updateTags);
 loadTags();
 rc.addEventListener('wd-label-change',loadTags);
 const kind=type.cloneNode(true);kind.removeAttribute('name');kind.id='wd-find-kind';
 Array.from(kind.options).find(o=>o.value===attachment?.value)?.remove();
 form.querySelector('.wf-kind').append(kind);
 form.querySelector('.wf-scope').append(scope);
 for(const child of menu.children)child.style.setProperty('display','none','important');
 menu.append(form);
 const chip=document.createElement('button');chip.className='wf-result';chip.hidden=true;chip.type='button';
 chip.setAttribute('aria-label',wdT('reset_advanced'));bar.before(chip);
 const quote=s=>'"'+s.replace(/[\x00-\x1f\x7f]/g,' ').replace(/["\\]/g,'\\$&')+'"';
 function date(value,offset){
   const d=new Date(value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+offset);
   return [d.getUTCDate(),'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()],d.getUTCFullYear()].join('-')
 }
 let query=null;
 function participantFilter(value) {
   const address = quote(value);
   return '(OR FROM ' + address + ' OR TO ' + address + ' OR CC ' + address + ' BCC ' + address + ')';
 }
 const isAddress=value=>/^[^\s@<>:]+@[^\s@<>:]+\.[^\s@<>:]+$/u.test(value);
 const original=rc.search_params;
 rc.search_params=function(...args){
   const result=original.apply(this,args);
   if(query){result._filter=query;result._scope=scope.value;delete result._q;delete result._headers;delete result._interval}
   else if(isAddress((result._q||'').trim())){
     const participant = participantFilter(result._q.trim());
     result._filter = result._filter && result._filter !== 'ALL' ? result._filter + ' ' + participant : participant;
     result._scope=scope.value||result._scope;
     delete result._q;delete result._headers;
   }
   return result
 };
 function clear(){
   query=null;chip.hidden=true;chip.textContent='';
 }
 const reset=rc.reset_search_filter;
 rc.reset_search_filter=function(...args){clear();return reset.apply(this,args)};
 quick.addEventListener('input',clear);
 rc.addEventListener('beforesearch',clear);
 function close(){if(bar.classList.contains('open'))toggle.click()}
 function clearFields(){
   for(const e of form.querySelectorAll('input')){if(e.type==='checkbox')e.checked=false;else e.value='';e.setCustomValidity('')}
   field('sizeUnit').selectedIndex=0;tag.open=false;updateTags();kind.value='ALL';scope.value='all';scope.dispatchEvent(new Event('change'));
 }
 function cancel(){
   if(rc.busy){setTimeout(cancel,80);return}
   clearFields();close();rc.command('reset-search')
 }
 chip.onclick=cancel;
 form.onreset=e=>{e.preventDefault();cancel()};
 form.oninput = () => {
    for (const key of ['end', 'sizeMin', 'sizeMax']) field(key).setCustomValidity('');
  };
 toggle.addEventListener('click',()=>{
   if(!bar.classList.contains('open'))return;
   if(!query&&quick.value.trim()){
     const m=quick.value.trim().match(/^(from|to|subject):(.*)$/i);
     field(m?({from:'sender',to:'recipient',subject:'subject'})[m[1].toLowerCase()]:isAddress(quick.value.trim())?'participant':'words').value=m?m[2].trim():quick.value.trim()
   }
   menu.scrollTop=0
 });
 form.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();toggle.focus()}};
 form.onsubmit=e=>{
   e.preventDefault();if(rc.busy)return;
   const start=field('start').value,end=field('end').value;
   if(start&&end&&start>end){field('end').setCustomValidity(wdT('date_order'));field('end').reportValidity();return}
   const terms=[],labels=[];
   for(const [key,op,title] of [['participant','ANY',wdT('chip_participant')],['sender','FROM',wdT('chip_from')],['recipient','TO',wdT('chip_to')],['subject','SUBJECT',wdT('chip_subject')],['words','BODY',wdT('chip_body')],['exclude','NOT TEXT',wdT('chip_without')]]){
     const value=field(key).value.trim();
     if(value){terms.push(op==='ANY'?participantFilter(value):op+' '+quote(value));labels.push(title+' · '+value)}
   }
   if(start){terms.push('SINCE '+date(start,0));labels.push(wdT('since_date',{date:start}))}
   if(end){terms.push('BEFORE '+date(end,1));labels.push(wdT('until_date',{date:end}))}
   const low = field('sizeMin'), high = field('sizeMax'), unit = field('sizeUnit');
    const scale = Number(unit.value);
    const minBytes = Math.ceil(low.valueAsNumber * scale);
    const maxBytes = Math.floor(high.valueAsNumber * scale);
    for (const input of [low, high]) {
      if (input.value && input.valueAsNumber * scale > 4294967294) {
        input.setCustomValidity(wdT('size_below_4gb'));
        return input.reportValidity();
      }
    }
    if (minBytes > maxBytes) {
      high.setCustomValidity(wdT('size_order'));
      return high.reportValidity();
    }
    if (low.value || high.value) {
      if (low.value) terms.push('LARGER ' + Math.max(0, minBytes - 1));
      if (high.value) terms.push('SMALLER ' + (maxBytes + 1));
      const range = [low.value && wdT('size_min',{value:low.value}),
                     high.value && wdT('size_max',{value:high.value})];
      labels.push(wdT('size_chip',{range:range.filter(Boolean).join(' ') + ' ' + unit.selectedOptions[0].text}));
    }
    if(field('files').checked){terms.push('('+(attachment?.value||'HEADER Content-Type "multipart/mixed"')+')');labels.push(wdT('with_attachments'))}
   const ids=selectedTags();
   if(ids.length){
     const expr=ids.map(id=>'KEYWORD '+id).reduce((a,b)=>'OR '+a+' '+b);
     terms.push('('+expr+')');labels.push((ids.length===1?wdT('label_one'):wdT('labels'))+' · '+tagNames(ids))
   }
   if(kind.value&&kind.value!=='ALL'){terms.push(kind.value);labels.push(kind.selectedOptions[0].text)}
   if(!terms.length){cancel();return}
   const where=scope.value;
   quick.value='';quick.dispatchEvent(new Event('change'));
   rc.reset_qsearch(true);scope.value=where;scope.dispatchEvent(new Event('change'));rc.set_searchscope(where);
   query=terms.join(' ');chip.hidden=false;chip.title=labels.join(' • ');chip.textContent=chip.title;
   close();rc.qsearch()
 };
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,form=document.getElementById('wd-find');
 if(!form||!rc?.message_list)return;
 const toggle=document.querySelector('#layout-list .searchbar a.options');
 const chip=document.querySelector('.wf-result');
 const inputs=[form.elements.participant,form.elements.sender,form.elements.recipient];
 function indicator(){
   const filled=Array.from(form.querySelectorAll('input')).some(e=>e.type==='checkbox'?e.checked:!!e.value.trim());
   const on=filled||form.querySelector('#wd-find-kind').value!=='ALL'||form.querySelector('#s_scope').value!=='all'||!chip.hidden;
   toggle.classList.toggle('wf-set',on);
   toggle.title=on?wdT('advanced_set'):wdT('advanced');
   toggle.setAttribute('aria-label',toggle.title)
 }
 for(const evt of ['input','change','reset'])form.addEventListener(evt,indicator);
 toggle.addEventListener('click',indicator);
 new MutationObserver(indicator).observe(chip,{attributes:true,attributeFilter:['hidden']});
 indicator();
 let timer;
 function stop(){
   clearTimeout(timer);
   if(inputs.includes(rc.ksearch_input))rc.ksearch_blur()
 }
 const original=rc.insert_recipient;
 rc.insert_recipient=function(id){
   const input=this.ksearch_input;
   if(!inputs.includes(input))return original.apply(this,arguments);
   const item=this.env.contacts?.[id];
   const raw=item?.email||item?.name||item;
   if(typeof raw!=='string')return;
   const addr=(raw.match(/<([^<>]+)>\s*$/)?.[1]||raw).trim();
   if(!addr.includes('@'))return;
   input.value=addr;input.dispatchEvent(new Event('change',{bubbles:true}));input.focus()
 };
 const results=rc.ksearch_query_results;
 rc.ksearch_query_results=function(items,...rest){
   const input=this.ksearch_input;
   if(!inputs.includes(input))return results.apply(this,arguments);
   const contacts=(items||[]).filter(c=>c?.type!=='group'||c.email);
   const output=results.call(this,contacts,...rest);
   const pane=this.ksearch_pane?.[0];
   if(pane&&pane.offsetWidth){
     const rect=input.getBoundingClientRect();
     const room=(window.visualViewport?.height||innerHeight)+(window.visualViewport?.offsetTop||0)-rect.bottom-8;
     const above=room<115&&rect.top>room;
     pane.classList.add('wf-contacts');
     pane.style.width=rect.width+'px';
     pane.style.maxHeight=Math.max(80,Math.min(245,above?rect.top-8:room))+'px';
     pane.style.top=(above?rect.top-pane.offsetHeight-3:rect.bottom+3)+'px'
   }
   return output
 };
 for(const input of inputs){
   input.setAttribute('autocomplete','off');input.setAttribute('role','combobox');
   input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');
   input.spellcheck=false;
   const schedule=()=>{
     stop();
     if(input.value.trim().length<Math.max(2,rc.env.autocomplete_min_length||0))return;
     timer=setTimeout(()=>{
       if(document.activeElement!==input||!input.offsetWidth)return;
       rc.ksearch_input=input;rc.ksearch_get_results()
     },220)
   };
   input.addEventListener('input',e=>{if(!e.isComposing)schedule()});
   input.addEventListener('compositionend',schedule);
   input.addEventListener('keydown',e=>{
     if(e.isComposing)return;
     if(rc.ksearch_visible()&&['ArrowUp','ArrowDown','Enter','Escape','Tab'].includes(e.key)){
       e.stopPropagation();
       if(e.key!=='Tab')e.preventDefault();
       rc.ksearch_keydown(e,input);
       rc.ksearch_pane?.[0]?.querySelector('.selected')?.scrollIntoView({block:'nearest'})
     }else if(['Enter','Escape','Tab'].includes(e.key))stop()
   });
   input.addEventListener('blur',()=>{setTimeout(()=>{if(rc.ksearch_input===input&&document.activeElement!==input)stop()},180)})
 }
 document.addEventListener('pointerdown',e=>{
   if(!inputs.includes(e.target)&&!e.target.closest('#rcmKSearchpane'))stop()
 },true);
 form.addEventListener('submit',stop,true);form.addEventListener('reset',stop,true);
 document.getElementById('searchmenu').addEventListener('scroll',stop);
 window.addEventListener('resize',stop)
});

window.addEventListener('load',()=>{
 const menu=document.querySelector('body.task-mail #layout-sidebar>.header');
 if(!menu||window!==top||!window.rcmail?.env.wd_modern_ui)return;
 const link=document.createElement('a');
 link.className='wd-newtab';
 link.href='https://newtab.webdoka.com/';
 link.target='_blank';link.rel='noopener noreferrer';
 link.title=wdT('newtab');
 link.setAttribute('aria-label',wdT('opens_new_tab',{title:link.title}));
 link.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><rect x="2" y="2" width="9" height="9" rx="3" fill="#2464ed"/><rect x="2" y="13" width="9" height="9" rx="3" fill="#10ae99"/><rect x="13" y="13" width="9" height="9" rx="3" fill="#8755ea"/><path d="M17.5 3v7M14 6.5h7" fill="none" stroke="#ef8614" stroke-width="2.6" stroke-linecap="round"/></svg>';
 menu.append(link)
});

// Append the next Roundcube page without clearing the reader or changing the URL.
window.addEventListener('load',()=>{
 const rc=window.rcmail,view=document.querySelector('#messagelist-content'),foot=document.querySelector('#layout-list .pagenav.footer');
 if(!rc?.message_list||!view||!foot||window!==top||!rc.env.wd_modern_ui)return;
 const more=document.createElement('button'),count=document.createElement('span'),topBtn=document.createElement('button');
 more.type=topBtn.type='button';more.textContent=wdT('more');more.title=wdT('load_more');
 topBtn.textContent='↑';topBtn.title=wdT('list_start');topBtn.setAttribute('aria-label',topBtn.title);
 count.setAttribute('aria-live','polite');
 const nav=document.createElement('div');nav.className='wd-stream';nav.append(topBtn,count,more);foot.append(nav);
 let page=1,pending=0,timeout,retry,failed=false;
 const near=()=>view.clientHeight>0&&view.scrollHeight-view.scrollTop-view.clientHeight<360;
 function paint(){
   const env=rc.env,n=view.querySelectorAll('tr.message').length;
   const enabled=!env.threading&&Number(env.current_page||1)===page;
   foot.classList.toggle('wd-streaming',enabled);
   if(!enabled)return;
   count.textContent=wdT('loaded_of',{n:n,total:env.messagecount??n});
   more.disabled=!!pending;more.hidden=page>=Number(env.pagecount||1);
   more.textContent=pending?wdT('loading'):failed?wdT('retry'):wdT('more');
   topBtn.disabled=view.scrollTop<1
 }
 function append(auto){
   clearTimeout(retry);
   if(pending||!foot.classList.contains('wd-streaming')||page>=rc.env.pagecount||rc.env.threading||rc.select_all_mode)return;
   if(auto&&(!near()||failed))return;
   if(rc.busy){retry=setTimeout(()=>append(auto),200);return}
   pending=page+1;paint();
   timeout=setTimeout(()=>{pending=0;failed=true;paint()},30000);
   const env=rc.env,data={_mbox:env.mailbox,_layout:env.layout,_page:pending};
   if(env.search_request)data._search=env.search_request;
   rc.http_request('list',data,rc.set_busy(true,'loading'))
 }
 const clear=rc.clear_message_list;
 rc.clear_message_list=function(...args){
   clearTimeout(timeout);clearTimeout(retry);pending=0;page=1;failed=false;
   foot.classList.remove('wd-streaming');
   return clear.apply(this,args)
 };
 rc.addEventListener('listupdate',()=>{
   if(pending){clearTimeout(timeout);if(Number(rc.env.current_page)===pending)page=pending;pending=0}
   paint()
 });
 let last=view.scrollTop;
 view.addEventListener('scroll',()=>{
   const down=view.scrollTop>last;last=view.scrollTop;topBtn.disabled=last<1;
   if(down&&near())append(true)
 },{passive:true});
 more.onclick=()=>append(false);topBtn.onclick=()=>{view.scrollTop=0};
 new MutationObserver(paint).observe(view.querySelector('tbody')||view,{childList:true});
 paint()
});

document.addEventListener('DOMContentLoaded',()=>{
 if(window.frameElement?.closest('.wd-compose'))document.documentElement.classList.add('wd-compact-editor')
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,logo=document.querySelector('#layout-menu #logo'),link=logo?.closest('a');
 if(!rc?.env.wd_modern_ui||!link||window!==top||getComputedStyle(logo).display==='none')return;
 link.classList.add('wd-home-refresh');
 link.href='./?_task=mail&_mbox=INBOX';
 link.title=wdT('inbox_check');
  if (rc.env.wd_account_email) link.title += ' · ' + rc.env.wd_account_email;
  link.setAttribute('aria-label',link.title);
 const refresh=document.querySelector('#messagelist-header .refresh');
 if(refresh)refresh.classList.add('wd-refresh-replaced');
  let rotation;
  function spin() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !link.animate) return;
    if (rotation?.playState === 'running') return;
    rotation = link.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 720, easing: 'ease-in-out' }
    );
  }
  const inInbox = () => rc.env.task === 'mail' && rc.env.mailbox === 'INBOX' &&
    !rc.env.search_request && (rc.env.current_page || 1) <= 1 && !rc.env.uid && !rc.env.action;
  const spinKey = 'wd-inbox-spin';
  try {
    const until = Number(sessionStorage.getItem(spinKey));
    sessionStorage.removeItem(spinKey);
    if (until > Date.now() && inInbox()) spin();
  } catch {}
  link.addEventListener('mouseenter', spin);
  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    spin();
    if (!inInbox()) {
      try { sessionStorage.setItem(spinKey, String(Date.now() + 10000)); } catch {}
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!rc.busy) rc.command('checkmail');
  }, true);
  const sort=document.querySelector('#messagelist-header a.options');
 if(sort){
   sort.classList.add('wd-sort');
   sort.title=wdT('sort_group');sort.setAttribute('aria-label',sort.title);
   const text=sort.querySelector('.inner');if(text)text.textContent=wdT('sort')
 }
});

window.addEventListener('load', () => {
  const rc = window.rcmail;
  const send = document.querySelector('body.action-compose .formbuttons .send');
  const draft = document.querySelector('.save.draft');
  if (!send || !draft || !rc) return;
  if (Number(rc.env.draft_autosave) > 30) {
    clearTimeout(rc.save_timer);
    rc.env.draft_autosave = 30;
    rc.auto_save_start();
  }

  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'btn wd-save-draft';
  save.textContent = rc.gettext('save');
  save.onclick = () => rc.command('savedraft', '', save);
  send.before(save);
  const sync = () => { save.disabled = !rc.commands.savedraft; };
  rc.addEventListener('enable-command', sync);
  sync();

  // Roundcube supplies the new UID only after the draft is stored.
  const setDraft = rc.set_draft_id;
  rc.set_draft_id = function (...args) {
    const result = setDraft.apply(this, args);
    if (args[0]) {
      const now = new Date();
      const time = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
      for (const label of [save, ...document.querySelectorAll('.content-frame-navigation .draft .inner')]) {
        label.textContent = rc.gettext('save') + ' · ' + time;
      }
    }
    return result;
  };
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,root=document.documentElement;
 const bar=document.querySelector('body.action-compose .content-frame-navigation .buttons');
 if(!root.classList.contains('wd-compact-editor')||!bar||!bar.querySelector('.send'))return;
 const tools=document.createElement('div');tools.className='wd-compose-tools';bar.append(tools);
 function action(label,icon,fn){
   const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);
   b.textContent=icon;b.onmousedown=e=>e.preventDefault();b.onclick=fn;tools.append(b);return b
 }
 const body=document.querySelector('#composebody'),container=document.querySelector('#composebodycontainer');
 const format=action(wdT('formatting'),'Aa',()=>{
   if(!rc.editor.is_html())container.querySelector('.mce-i-html')?.click();
   else container.classList.toggle('wd-hide-format')
 });
 format.className='wd-aa';
 action(wdT('attach'),'',()=>rc.upload_input('uploadform'));
 const picker=document.createElement('div');picker.className='wd-emojis';picker.popover='auto';document.body.append(picker);
 const smile=action(wdT('emoji'),'',()=>{
   if(picker.matches(':popover-open'))return picker.hidePopover();
   picker.showPopover();const r=smile.getBoundingClientRect();
   picker.style.left=Math.max(5,Math.min(innerWidth-picker.offsetWidth-6,r.left-picker.offsetWidth/2))+'px';
   picker.style.top=Math.max(4,r.top-picker.offsetHeight-6)+'px'
 });
 for(const symbol of '🙂 😊 😄 😂 😉 😍 🤔 😎 👍 👌 🙏 👋 🤝 👏 💪 🙌 ❤️ ✅ 🎉 🔥 ✨ 🚀 📌 💡'.split(' ')){
   const b=document.createElement('button');b.type='button';b.textContent=symbol;b.onmousedown=e=>e.preventDefault();
   b.onclick=()=>{
     picker.hidePopover();
     if(rc.editor.is_html()){const ed=window.tinymce?.get(body.id);if(ed){ed.focus();ed.insertContent(symbol)}}
     else{body.focus();body.setRangeText(symbol,body.selectionStart,body.selectionEnd,'end');body.dispatchEvent(new Event('input',{bubbles:true}))}
   };picker.append(b)
 }
 function mirror(selector,label,icon){
   const orig=document.querySelector('#toolbar-menu '+selector+', #messagetoolbar '+selector);if(!orig)return;
   const b=action(label,icon,()=>orig.click());
   const sync=()=>{b.disabled=orig.classList.contains('disabled');b.title=label+(b.disabled?' · '+wdT('unavailable'):'')};
   new MutationObserver(sync).observe(orig,{attributes:true,attributeFilter:['class']});sync()
 }
 const sigButton=action(wdT('signature'),'',()=>window.wdSignature?.open());
 window.wdSignature?.bind(sigButton);
 const replies=action(wdT('canned'),'',null);
 replies.dataset.popup='responses-menu';replies.dataset.popupPos='top';UI.popup_init(replies);
 mirror('.spellcheck',wdT('spelling'),'');
});

document.addEventListener('DOMContentLoaded',()=>{
 const rc=window.rcmail,from=document.querySelector('body.action-compose select[name="_from"]');
 if(!from||!rc?.env.wd_modern_ui)return;
 let button,id;
 const dialog=document.createElement('dialog');dialog.className='wd-signature';
 dialog.innerHTML='<strong>'+wdT('signature_sender')+'</strong><p></p><textarea maxlength="4000" rows="5" aria-label="'+wdT('signature_text')+'" placeholder="'+wdT('signature_text')+'"></textarea><small>'+wdT('signature_help')+'</small><div><button type="button">'+wdT('cancel')+'</button><button type="button">'+wdT('save_insert')+'</button></div>';
 document.body.append(dialog);
 const area=dialog.querySelector('textarea'),[cancel,save]=dialog.querySelectorAll('button');
 cancel.onclick=()=>dialog.close();
 function sync(){
   const label=(rc.env.signatures?.[from.value]?wdT('insert_signature'):wdT('create_signature'))+' · '+from.selectedOptions[0].textContent;
   if(button){button.title=label;button.setAttribute('aria-label',label)}
   document.querySelectorAll('a.signature').forEach(a=>{
     a.classList.toggle('wd-empty-sig',!rc.env.signatures?.[from.value]);a.title=label
   })
 }
 function open(){
   if(rc.busy||!rc.editor)return;
   id=from.value;
   if(rc.env.signatures?.[id]){rc.change_identity(from,true);return}
   dialog.querySelector('p').textContent=from.selectedOptions[0].textContent;
   area.value='';dialog.showModal();area.focus()
 }
 save.onclick=()=>{
   if(!area.value.trim()){area.focus();return}
   if(rc.busy||from.value!==id)return;
   rc.http_post('plugin.wdSignature',{_iid:id,_signature:area.value.trim()},rc.set_busy(true,'saving'))
 };
 rc.addEventListener('plugin.wdSignature',res=>{
   if(!res.ok){rc.display_message(wdT('signature_failed'),'error');return}
   if(!rc.env.signatures||Array.isArray(rc.env.signatures))rc.env.signatures={...rc.env.signatures};
   rc.env.signatures[res.id]={text:res.text,html:res.html};
   if(dialog.open&&String(res.id)===from.value){dialog.close();rc.change_identity(from,true)}
   sync()
 });
 document.addEventListener('click',e=>{
   if(e.target.closest('a.signature.wd-empty-sig')){e.preventDefault();e.stopImmediatePropagation();open()}
 },true);
 window.wdSignature={open,bind:b=>{button=b;sync()}};
 rc.addEventListener('change_identity',sync);window.addEventListener('load',sync);from.addEventListener('change',sync)
});

window.addEventListener('load',()=>{
 const list=document.querySelector('#attachment-list'),foot=document.querySelector('.content-frame-navigation:has(.wd-compose-tools)');
 if(!list||!foot)return;
 const strip=document.createElement('div');strip.className='wd-files';strip.setAttribute('aria-live','polite');foot.before(strip);
 function draw(){
   strip.replaceChildren();
   for(const li of list.children){
     const name=li.querySelector('.filename'),del=li.querySelector('a.delete');
     const chip=document.createElement('div'),file=document.createElement('button');
     file.type='button';file.textContent=file.title=(name||li).textContent.trim();file.disabled=!name;
     file.onclick=()=>name?.click();chip.append(file);
     if(del){
       const x=document.createElement('button');x.type='button';x.title=wdT('delete_file',{name:file.title});x.setAttribute('aria-label',x.title);
       x.textContent='×';x.onclick=()=>del.click();chip.append(x)
     }
     strip.append(chip)
   }
 }
 new MutationObserver(draw).observe(list,{childList:true,subtree:true,characterData:true});draw()
});

window.addEventListener('load',()=>{
 const side=document.querySelector('body.wd-inbox #layout-sidebar'),grip=side?.querySelector('.column-resizer');
 if(!grip||!window.rcmail?.env.wd_modern_ui)return;
 const desk=matchMedia('(min-width:1050px)');
 const update=()=>{
   const w=parseFloat(side.style.width);
   side.classList.toggle('wd-narrow',desk.matches&&w>0&&w<170);
   side.classList.toggle('wd-snap',desk.matches&&w>0&&w<=112);
   if(!side.classList.contains('wd-narrow'))hidePeek();
   grip.setAttribute('aria-valuenow',side.classList.contains('wd-snap')?76:w||side.offsetWidth)
 };
 let hoverTimer;
 function hidePeek(){clearTimeout(hoverTimer);side.classList.remove('wd-peek')}
 function enter(e){
   if(e.pointerType!=='mouse'||e.buttons||!side.classList.contains('wd-narrow')||e.target===grip||side.classList.contains('wd-peek'))return;
   clearTimeout(hoverTimer);
   hoverTimer=setTimeout(()=>{
     if(side.matches(':hover')&&!grip.matches(':hover')&&side.classList.contains('wd-narrow')&&!grip.classList.contains('active')){
       side.style.setProperty('--wd-base',side.offsetWidth+'px');
       side.classList.add('wd-peek')
     }
   },180)
 }
 side.addEventListener('pointerenter',enter);
 grip.addEventListener('pointerenter',hidePeek);
 side.addEventListener('pointerover',e=>{if(e.relatedTarget===grip)enter(e)});
 const navMenu = document.getElementById('layout-menu');
  side.addEventListener('pointerleave', event => {
    if (!navMenu?.contains(event.relatedTarget)) hidePeek();
  });
  navMenu?.addEventListener('pointerleave', event => {
    if (!side.contains(event.relatedTarget)) hidePeek();
  });
 window.addEventListener('blur',hidePeek);
 window.addEventListener('resize',hidePeek);
 side.addEventListener('keydown',e=>{if(e.key==='Escape')hidePeek()});
 const titles=()=>{
   for(const a of side.querySelectorAll('#mailboxlist li>a,.wt-name,.wt-add,#wd-write,summary')){
     const label=Array.from(a.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||a.getAttribute('aria-label')||a.innerText.trim();
     if(label){
       a.title=label;a.setAttribute('aria-label',label);
       if(a.matches('#mailboxlist li>a')&&!a.parentElement.matches('.inbox,.sent,.drafts,.junk,.trash,.archive,.spam,.outbox')){
         a.dataset.wdLetter=Array.from(label)[0].toLocaleUpperCase().slice(0,2)
       }
     }
   }
 };
 grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-label',wdT('folder_width'));grip.setAttribute('aria-orientation','vertical');
 grip.setAttribute('aria-valuemin','76');
 grip.addEventListener('keydown',e=>{
   if(!desk.matches||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   const w=side.offsetWidth;
   const next=e.key==='Home'?100:e.key==='End'?230:e.key==='ArrowRight'?(w<113?124:w+16):w-16;
   side.style.flex='none';side.style.width=Math.max(100,Math.min(innerWidth*.4,next))+'px'
 });
 new MutationObserver(update).observe(side,{attributes:true,attributeFilter:['style']});
 new MutationObserver(titles).observe(side.querySelector('#folderlist-content'),{childList:true,subtree:true});
 desk.addEventListener('change',update);titles();update()
});

window.addEventListener('load',()=>{
 const rc=window.rcmail;
 if(!rc?.message_list)return;
 for(const a of document.querySelectorAll('#toolbar-menu a.options.hidden-large')){
   const text=a.querySelector('.inner');if(text)text.textContent=wdT('sort')
 }
 for(const old of document.querySelectorAll('#messagelist-header a.threads,#toolbar-menu a.threads')){
 if(!old||!rc?.message_list)return;
 const link=document.createElement('a');
 link.className=old.className.replace(/\bdisabled\b/g,'')+' wd-thread-toggle';link.href='#';link.role='button';
 link.innerHTML='<span class="inner">'+wdT('threads')+'</span>';old.replaceWith(link);
 function sync(){
   const on=!!rc.env.threading;
   link.setAttribute('aria-pressed',String(on));
   link.title=on?wdT('threads_off'):wdT('threads_on');
 }
 link.onclick=e=>{
   e.preventDefault();e.stopPropagation();
   if(!rc.busy)rc.set_list_options(null,undefined,undefined,rc.env.threading?0:1)
 };
 link.onkeydown=e=>{if(e.key===' '){e.preventDefault();link.click()}};
 rc.addEventListener('listupdate',sync);sync()
 }
});

window.addEventListener('load',()=>{
 const rc=window.rcmail;
 if(!rc?.env.wd_modern_ui||!document.querySelector('#message-header,#message-headers'))return;
 let current='',address='';
 function showAddress(menu){
   const row=menu?.querySelector('a.addressbook')?.closest('li');
   if(!row||!current||menu.querySelector('.wd-mail-card'))return;
   const box=document.createElement('li');
   box.className='wd-mail-card';
   const email=document.createElement('strong');
   email.textContent=address;
   email.dir='ltr';
   email.style.userSelect='text';
   email.style.webkitUserSelect='text';
   box.append(email);
   row.before(box);
 }
 function reset(){
   for(const doc of new Set([document,parent.document])){
     doc.querySelectorAll('.wd-mail-card').forEach(e=>e.remove());
     doc.querySelectorAll('.wd-hide-add').forEach(e=>e.classList.remove('wd-hide-add'))
   }
   document.querySelectorAll('#mailto-menu .wd-hide-add').forEach(e=>e.classList.remove('wd-hide-add'))
 }
 document.addEventListener('click',e=>{
   const a=e.target.closest('a[href^="mailto:"]');if(!a)return;
   current='';reset();
   if(!a.closest('#message-header,#message-headers'))return;
   try{address=decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]).trim()}catch{return}
   if(!address.includes('@'))return;
   current=address.toLowerCase();
   showAddress(document.querySelector('#mailto-menu'));
   requestAnimationFrame(()=>showAddress(parent.document.querySelector('.popover.show [aria-labelledby="aria-label-mailtomenu"]')))
   if(current.includes('@'))rc.http_post('plugin.wdLookup',{_email:current})
 },true);
 rc.addEventListener('plugin.wdLookup',data=>{
   const menu=parent.document.querySelector('.popover.show [aria-labelledby="aria-label-mailtomenu"]')||document.querySelector('#mailto-menu'),add=menu?.querySelector('a.addressbook');
   if(!add||data.email!==current||!data.items.length)return;
   showAddress(menu);
   const box=menu.querySelector('.wd-mail-card');
   if(!box||box.dataset.loaded)return;
   box.dataset.loaded='1';
   for(const c of data.items){
     if(c.name&&c.name.toLowerCase()!==current){const n=document.createElement('strong');n.textContent=c.name;box.append(n)}
     for(const v of [c.org,...c.phone].filter(Boolean)){
       const line=document.createElement('div');line.textContent=v;box.append(line)
     }
     if(Number.isSafeInteger(c.id)&&c.id>0){
       const link=document.createElement('a');
       link.className='wd-open-contact';
       link.href=new URL(rc.url('addressbook/show',{_source:'0',_cid:c.id,_framed:0}),document.baseURI).href;
       link.target='_blank';link.rel='noopener';
       link.textContent=wdT('open_card');
       link.title=wdT('open_card_tab');
       link.setAttribute('aria-label',wdT('open_card_named',{name:c.name||current}));
       link.addEventListener('click',event=>event.stopPropagation());
       box.append(link)
     }
   }
   const compose=menu.querySelector('a.compose');
   if(compose)(compose.querySelector('.inner')||compose).textContent=wdT('compose_mail');
   const row=add.closest('li');row.before(box);row.classList.add('wd-hide-add');
   window.jQuery?.(menu).data('button')?.popover?.('update')
 })
});

window.addEventListener('load',()=>{
 const box=document.getElementById('remote-objects-message');
 const always=box?.querySelector('a[href="#loadremotealways"]');
 if(!always||!window.rcmail?.env.wd_modern_ui||!always.getAttribute('onclick')?.includes("load-remote', 2"))return;
 always.title=always.textContent.trim();
 always.setAttribute('aria-label',wdT('always_allow_aria',{title:always.title}));
 always.textContent=wdT('always_allow');
 box.classList.add('wd-remote-choice')
});

// Mobile message reader — keep the trigger outside Elastic's rebuilt button group.
window.addEventListener('load',()=>{
 const rc=window.rcmail,nav=document.querySelector('#layout-content .content-frame-navigation');
 if(window!==top||rc?.env.task!=='mail'||!rc.message_list||!nav?.querySelector('.buttons'))return;
 const trigger=document.createElement('a'),panel=document.createElement('div');
 trigger.href='#';trigger.className='button wd-phone-answer';trigger.role='button';
 trigger.innerHTML='<span class="inner">'+wdT('reply_action')+'</span>';
 trigger.setAttribute('aria-label',wdT('reply_or_forward'));
 trigger.setAttribute('aria-expanded','false');
 panel.id='wd-answer-options';panel.role='group';panel.setAttribute('aria-label',wdT('reply_or_forward'));
 trigger.setAttribute('aria-controls',panel.id);
 panel.hidden=true;document.body.append(panel);nav.querySelector('.buttons').before(trigger);
 const selected=()=>rc.message_list.get_single_selection();
 let uid;
 function close(){panel.hidden=true;trigger.setAttribute('aria-expanded','false')}
 for(const [cmd,label,glyph] of [['reply',wdT('reply_action'),'\uf3e5'],['reply-all',wdT('reply_all'),'\uf122'],['forward',wdT('forward_action'),'\uf064']]){
   const item=document.createElement('button'),icon=document.createElement('i');
   icon.setAttribute('aria-hidden','true');icon.textContent=glyph;
   item.type='button';item.dataset.action=cmd;item.append(icon,label);panel.append(item);
   item.onclick=()=>{
     close();
     if(!rc.busy&&uid&&uid===selected()&&rc.commands[cmd])rc.command(cmd,cmd==='reply-all'?'sub':'',item)
   };
 }
 trigger.onclick=e=>{
   e.preventDefault();e.stopPropagation();
   if(!panel.hidden)return close();
   uid=selected();if(!uid||rc.busy)return;
   for(const item of panel.children)item.disabled=!rc.commands[item.dataset.action];
   panel.hidden=false;position();
   trigger.setAttribute('aria-expanded','true');
   if(!e.detail)panel.querySelector('button:enabled')?.focus()
 };
 trigger.onkeydown=e=>{if(e.key===' '){e.preventDefault();trigger.click()}};
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!trigger.contains(e.target)&&!panel.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){close();trigger.focus()}});
 function position(){
   if(panel.hidden)return;
   if(!trigger.offsetWidth)return close();
   const r=trigger.getBoundingClientRect();

   panel.style.left=Math.max(8,Math.min(innerWidth-panel.offsetWidth-8,r.left))+'px';
   panel.style.bottom=innerHeight-r.top+6+'px';
 }
 window.addEventListener('resize',position);
 trigger.title=wdT('choose_action');
 function checkSelection(){
   if(!panel.hidden&&(uid!==selected()||!trigger.getClientRects().length))close()
 }
 rc.message_list.addEventListener('select',checkSelection);rc.addEventListener('listupdate',checkSelection);
 new MutationObserver(checkSelection).observe(nav,{attributes:true,attributeFilter:['class']});
 const frame=document.querySelector('#messagecontframe');
 function bindFrame(){
   try{frame?.contentDocument?.addEventListener('pointerdown',close,true)}catch{}
 }
 frame?.addEventListener('load',bindFrame);bindFrame();
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,list=rc?.message_list;
 if(!list||rc.env.task!=='mail')return;
 function draw(uid){
   const row=list.rows[uid]?.obj;
   if(!row)return;
   const old=row.querySelector('.wd-result-folder');
   if(!rc.env.search_request){old?.remove();return}
   const link=row.querySelector('span.subject a,td.subject a');
   const box=rc.get_message_mailbox(String(uid))||rc.env.mailbox;
   if(!link||!box){old?.remove();return}
   const names={INBOX:wdT('inbox'),Trash:wdT('trash'),Junk:wdT('junk'),Sent:wdT('sent'),Drafts:wdT('drafts'),Archive:wdT('archive')};
   const path=box.split(rc.env.delimiter||'/').map(k=>Object.hasOwn(names,k)?names[k]:k).join(' › ');
   const badge=old||document.createElement('span');
   badge.className='wd-result-folder';
   badge.textContent=path;badge.title=wdT('folder_title',{box:box});
   if(!old)link.before(badge)
 }
 let frame;
 function refresh(){
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
     if(rc.env.search_request)Object.keys(list.rows).forEach(draw);
     else document.querySelectorAll('#messagelist .wd-result-folder').forEach(n=>n.remove())
   })
 }
 rc.addEventListener('insertrow',e=>{if(rc.env.search_request)requestAnimationFrame(()=>draw(e.uid))});
 rc.addEventListener('listupdate',refresh);refresh()
});
/* Pilot list actions */
window.addEventListener('load', () => {
  const rc = window.rcmail, list = rc?.message_list;
  const table = document.querySelector('#messagelist'), head = document.querySelector('#messagelist-header');
  if (!list || !table || !head || !window.UI) return;
  const search = document.querySelector('#layout-list .searchbar');
  if (!search) return;
  const bulk = document.createElement('div');
  bulk.className = 'wd-actions wd-bulk';
  bulk.setAttribute('role','group');
  bulk.setAttribute('aria-label',wdT('selected_actions'));
  search.after(bulk);
  function button(box, title, glyph) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label',title);
    b.textContent = String.fromCodePoint(glyph);
    box.append(b);
    return b;
  }
  const frame = document.querySelector('#messagecontframe');
  function blockTarget(index) {
    if (!frame || rc.select_all_mode || list.get_selection().length !== 1) return;
    const id = String(list.get_single_selection());
    const match = /^(\d+)(?:-(.+))?$/.exec(id);
    if (!match) return;
    const uid = match[1], box = match[2] || rc.env.mailbox;
    const doc = frame.contentDocument;
    const env = doc?.defaultView?.rcmail?.env;
    let addr;
    if (String(env?.uid) === uid && env?.mailbox === box) {
      addr = doc.querySelector('#message-header .wb-action[data-sender], #message-headers .wb-action[data-sender]')?.dataset.sender;
    }
    if (!addr && box === 'INBOX') {
      const sender = list.rows[id]?.obj?.querySelector('.fromto .rcmContactAddress');
      addr = sender?.getAttribute('title') || sender?.dataset.originalTitle;
    }
    if (!addr || !/^[^\s<>@]+@[^\s<>@]+$/.test(addr)) return;
    return {id,uid,box,value:index ? addr.split('@')[1] : addr};
  }
  const controls = [];
  for (const [key,title,icon] of [
    ['delete',wdT('delete'),0xf2ed],['archive',wdT('archive'),0xf187],['junk',wdT('spam'),0xf7e4],
    ['notjunk',wdT('not_spam'),0xf2ea], 
    ['block-address',wdT('block_address_short'),0xf05e],['block-domain',wdT('block_domain_short'),0xf0ac],
    ['markmessage',wdT('mark'),0xf02b],
    ['labels',wdT('labels'),0xf02c],['more',wdT('more'),0xf141]
  ]) {
    const source = document.querySelector('#layout-content .header a.'+key) ||
      document.querySelector('#toolbar-menu a.'+key);
    if (key.startsWith('block-')) {
      const index = key === 'block-address' ? 0 : 1;
      const b = button(bulk,title,icon);
      b.dataset.action = key;
      b.onclick = () => { const target = blockTarget(index);
        if (!rc.busy && target) document.dispatchEvent(new CustomEvent('wd-list-block',{detail:{...target,anchor:b}})); };
      controls.push({b,key,index});
      continue;
    }
    if (!source && key !== 'labels') continue;
    if (key === 'markmessage') {
      const b = button(bulk,wdT('mark_unread'),0xf0e0);
      b.dataset.action = key;
      b.onclick = () => {
        const next = readAction();
        if (!rc.busy && next) {
          rc.mark_message(next);
          sync();
        }
      };
      controls.push({source,b,key});
      continue;
    }
    const b = button(bulk,title,icon);
    b.dataset.action = key;
    controls.push({source,b,key});
      if (source?.dataset.popup) {
        b.dataset.popup = source.dataset.popup;
        UI.popup_init(b);
        window.jQuery(b).on('show.bs.popover', () => {
          window.jQuery(document.getElementById(b.dataset.popup)).data('button',b);
        });
      } else if (key === 'labels') {
        b.onclick = () => document.dispatchEvent(new CustomEvent('wd-bulk-labels',{detail:b}));
      } else {
        b.onclick = () => {
          if (!rc.busy && !source.matches('.disabled,[aria-disabled=true]')) source.click();

        };
      }
  }
  function readAction() {
    const ids = list.get_selection();
    if (!ids.length) return null;
    if (rc.select_all_mode) return 'unread';
    for (const id of ids) {
      const row = list.rows[id];
      const unread = !!(row && (row.unread || row.obj?.classList.contains('unread')));
      if (!unread) return 'unread';
    }
    return 'read';
  }
  function sync() {
    const n = list.get_selection().length;
    for (const {source,b,key,index} of controls) {
      if (index !== undefined) {
        b.disabled = !blockTarget(index);
        continue;
      }
      if (key === 'markmessage') {
        const next = readAction();
        const unreadAction = next !== 'read';
        const title = unreadAction ? wdT('mark_unread') : wdT('mark_read');
        b.title = title;
        b.setAttribute('aria-label',title);
        b.textContent = String.fromCodePoint(unreadAction ? 0xf0e0 : 0xf2b6);
        b.hidden = !!source && (source.hidden || source.matches('.hidden') || source.style.display === 'none');
        b.disabled = !n || !next;
        continue;
      }
      b.hidden = !!source && (source.hidden || source.matches('.hidden') || source.style.display === 'none');
      b.disabled = !n || (key === 'labels' ? !!rc.select_all_mode || n > 1000 :
        source.matches('.disabled,[aria-disabled=true]'));
    }
  }
  frame?.addEventListener('load',sync);
  list.addEventListener('select',sync);
  rc.addEventListener('listupdate',sync);
  rc.addEventListener('aftermark',sync);
  new MutationObserver(sync).observe(table,{subtree:true,attributes:true,attributeFilter:['class']});
  const toolbar = document.querySelector('#toolbar-menu');
  if (toolbar) new MutationObserver(sync).observe(toolbar,{subtree:true,attributes:true,attributeFilter:['class','style']});
  sync();
});

window.addEventListener('load', () => {
  if (window !== window.top || !document.body.matches('.task-addressbook.action-show')) return;
  const header = document.querySelector('.contact-header');
  const content = header?.closest('.formcontent');
  if (!content) return;
  content.classList.add('wd-contact-page');
  const edit = document.querySelector('#layout > .formbuttons .edit');
  if (edit) {
    const buttons = edit.parentElement;
    header.append(edit);
    if (!buttons.childElementCount) buttons.remove();
  }
});
// Restore only a lost preview. Leave a loaded message and its scroll position intact.
document.addEventListener('click', (event) => {
  const panel = event.target.closest?.('#wd-dock > header')?.parentElement;
  const rc = window.rcmail;
  const list = rc?.message_list;
  const frame = document.getElementById('messagecontframe');
  if (!panel || !list || !frame || innerWidth < 1050) return;
  const id = list.get_single_selection();
  const box = rc.env.mailbox;
  if (!id) return;
  requestAnimationFrame(() => {
    if (!panel.isConnected || panel.matches('.large:not(.mini)') || rc.busy ||
        box !== rc.env.mailbox || id !== list.get_single_selection() || !frame.isConnected) return;
    const doc = frame.contentDocument;
    if (!doc || doc.readyState !== 'complete') return;
    if (doc.querySelector('#messagebody, #message-header, #message-headers')) {
      if (!frame.offsetHeight || getComputedStyle(frame).visibility === 'hidden') {
        frame.style.visibility = 'visible';
        rc.show_contentframe(true);
      }
    } else if (doc.URL === 'about:blank' || (rc.env.blankpage && doc.URL.includes(rc.env.blankpage))) {
      rc.show_message(id, false, true);
    }
  });
}, true);

window.addEventListener('load', () => {
  const rc = window.rcmail;
  if (!rc?.env.wd_modern_ui || rc.env.action !== 'plugin.managesieve') return;
  const sets = document.getElementById('filtersetslist');
  const action = document.querySelector('#filtersetmenu-menu a.status');
  if (sets && action) {
    const label = action.querySelector('.inner') || action;
    const original = label.textContent;
    const updateStatus = () => {
      const id = rc.filtersets_list?.get_single_selection();
      const row = sets.querySelector('[id="rcmrow' + id + '"]');
      const state = !row ? '' : row.classList.contains('disabled') ? 'off' : 'on';
      action.dataset.wdSet = state;
      const text = !state ? original : state === 'on'
        ? wdT('set_enabled')
        : wdT('set_disabled');
      label.textContent = text;
      action.title = text;
      action.setAttribute('aria-label', text);
    };
    new MutationObserver(updateStatus).observe(sets, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['class']
    });
    rc.filtersets_list?.addEventListener('select', updateStatus);
    updateStatus();
  }
  rc.addEventListener('beforeplugin.managesieve-setact', () => {
    const id = rc.filtersets_list?.get_single_selection();
    const row = document.getElementById('rcmrow' + id);
    if (row?.classList.contains('disabled')) return;
    if (!window.confirm(wdT('disable_set_q'))) return false;
  });
});

document.addEventListener('DOMContentLoaded', () => {
  const sidebar = document.querySelector('body:is(.task-addressbook,.task-settings) #layout-sidebar');
  const layout = sidebar?.closest('#layout');
  if (!layout || !layout.querySelector('#taskmenu')) return;

  const observer = new ResizeObserver(() => {
    layout.style.setProperty('--wd-storage', sidebar.offsetWidth + 'px');
  });
  observer.observe(sidebar);
  layout.classList.add('wd-section-nav');
});
