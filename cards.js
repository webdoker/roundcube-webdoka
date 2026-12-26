window.addEventListener('load',()=>{
 const rc=window.rcmail;
 if(!rc?.env.wd_modern_ui)return;
 const el=(tag,cls='',text='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=text;return x};
 const tree=document.querySelector('#directorylist');
 if(tree){
   function counts(data){
     const root=tree.querySelector('li.addressbook>a[rel="0"]');
     if(root&&data?.book!=null){
       const label=Array.from(root.childNodes).find(n=>n.nodeType===3&&n.textContent.trim());
       if(label&&label.textContent.trim()!==wdT('all_contacts'))label.textContent=wdT('all_contacts');
       root.dataset.wdCount=data.book;root.title=wdT('all_contacts_count',{count:data.book})
     }
     for(const a of tree.querySelectorAll('li.contactgroup>a[rel^="0:"]')){
       const n=data?.[a.getAttribute('rel').slice(2)];
       if(n!=null)a.dataset.wdCount=n
     }
   }
   counts(rc.env.wd_book_counts);
   let timer;
   function refresh(){clearTimeout(timer);timer=setTimeout(()=>rc.http_post('plugin.wdGroupCounts',{}),350)}
   rc.addEventListener('plugin.wdGroupCounts',counts);
   rc.addEventListener('listupdate',refresh);
   new MutationObserver(refresh).observe(tree,{childList:true,subtree:true});
   const list=document.querySelector('#contacts-table tbody');
   if(list)new MutationObserver(refresh).observe(list,{childList:true});
   document.querySelector('#contact-frame')?.addEventListener('load',refresh)
 }
 const card=rc.env.wd_card_data,tabs=document.querySelector('#contacttabs');
 if(!card||!tabs)return;
 const form=tabs.closest('form'),section=el('section','wd-fields'),items=el('div');
 const fields=[],hidden=el('input');hidden.type='hidden';hidden.name='_wdcard';
 const snapshot=()=>{
   const state={};
   if(form)for(const e of form.elements){
     if(!e.name||e===hidden)continue;
     const key=e.name.replace(/^_/,'').replace(/\[.*$/,'');
     (state[key]??=[]).push(e.value)
   }
   return state
 };
 const before=snapshot();
 function sync(){
   const after=snapshot(),dirty=new Set();
   for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
     if(JSON.stringify(before[k])!==JSON.stringify(after[k])){
       dirty.add(k);dirty.add(k.replace(/^subtype_/,''));if(k.startsWith('address'))dirty.add('address')
     }
   }
   hidden.value=JSON.stringify({hash:card.hash,dirty:[...dirty],fields:fields.filter(f=>f.changed)})
 }
 function input(title,value){
   const t=el('input');t.placeholder=title;t.setAttribute('aria-label',title);t.value=value;t.maxLength=1024;return t
 }
 function row(f){
   const r=el('div','wd-field');
   const label=f.label.replace(/^_\$!<(.*)>!\$_$/,'$1');
   if(!form){
     if(f.native&&!label)return;
     r.append(el('strong','',label||f.name),el('span','',f.value));items.append(r);return
   }
   fields.push(f);
   const name=input(wdT('field_name'),label);
   r.append(el('strong','',f.name),name);
   name.oninput=()=>{f.label=name.value;f.changed=true;sync()};
   if(f.native)r.append(el('span','',f.value));
   else{
     const val=input(wdT('value'),f.value);r.append(val);
     val.oninput=()=>{f.value=val.value;f.changed=true;sync()};
     const del=el('button','','×');del.title=wdT('delete_field');del.type='button';
     del.onclick=()=>{f.value='';f.changed=true;r.remove();sync()};r.append(del)
   }
   items.append(r);return r
 }
 section.append(el('h3','',wdT('extra_fields')),items);
 card.fields.forEach(row);
 if(form){
   const add=el('select');add.setAttribute('aria-label',wdT('add_extra'));
   add.add(new Option(wdT('add_field'),''));
   for(const [key,title] of Object.entries(card.types))if(!['X-WD-ORIGINAL-EMAIL','X-AIM','X-ICQ'].includes(key))add.add(new Option(title,key));
   add.onchange=()=>{if(!add.value)return;const r=row({id:null,type:add.value,name:card.types[add.value],label:'',value:''});add.value='';r.querySelector('input').focus()};
   section.append(add,hidden);
   for(const ev of ['input','change','submit'])form.addEventListener(ev,sync,true);
   new MutationObserver(sync).observe(tabs,{childList:true,subtree:true});
   rc.addEventListener('beforesave',sync);sync()
 }
 if(form||items.children.length)tabs.after(section)
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,menu=document.querySelector('#listselect-menu ul'),list=rc?.contact_list;
 if(!menu||!list||!rc.env.wd_modern_ui)return;
 for(const [cls,text] of [['invert',wdT('invert_sel')],['none',wdT('clear_sel')],['selection',wdT('show_checks')]]){
   const a=menu.querySelector('a.'+cls);
   if(a){(a.querySelector('.inner')||a).textContent=text;a.title=text}
 }
 const pageLink=menu.querySelector('a.page');
 if(pageLink)(pageLink.querySelector('.inner')||pageLink).textContent=wdT('all_loaded');
 const item=document.createElement('li'),link=document.createElement('a');
 link.href='#';link.className='select page active wd-select-all';link.setAttribute('role','menuitem');
 link.textContent=wdT('select_all');item.append(link);menu.prepend(item);
 const available=()=>String(rc.env.source)==='0'&&!rc.env.search_request;
 const update=()=>{item.hidden=!available();item.style.display=available()?'':'none'};
 update();
 let pending=null;
 link.onclick=e=>{
   e.preventDefault();
   if(rc.busy||!available())return;
   const group=rc.env.group||'';
   pending=String(group);
   rc.list_contacts_clear();
   rc.env.current_page=1;
   rc.http_request('list',{_source:'0',_gid:group,_page:1,_wdall:1},rc.set_busy(true,'loading'));
   rc.update_state({_source:'0',_gid:group,_page:null})
 };
 rc.addEventListener('listupdate',()=>{
   update();
   const group=pending;pending=null;
   const loaded=rc.env.wd_select_loaded;delete rc.env.wd_select_loaded;
   if(!loaded||!available()||String(rc.env.group||'')!==group)return;
   if(rc.env.pagecount>1)return rc.display_message(wdT('partial_list'),'warning');
   list.select_all('');
   rc.display_message(wdT('selected_contacts',{count:list.get_selection().length}),'confirmation')
 })
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,menu=document.querySelector('#layout-list #searchmenu'),quick=document.querySelector('#searchform');
 const bar=quick?.closest('.searchbar'),toggle=bar?.querySelector('a.options');
 if(!rc?.contact_list||!toggle||!menu)return;
 const form=document.createElement('form');form.className='wd-contact-find';form.autocomplete='off';
 for(const [key,title] of Object.entries({name:wdT('display_name'),firstname:wdT('firstname'),surname:wdT('surname'),email:wdT('email'),phone:wdT('phone'),organization:wdT('organization'),jobtitle:wdT('jobtitle'),notes:wdT('notes')})){
  const label=document.createElement('label'),i=document.createElement('input');
  label.textContent=title;i.name='_search_'+key;i.maxLength=200;label.append(i);form.append(label)
 }
 form.insertAdjacentHTML('beforeend','<small>'+wdT('search_all_books')+'</small><div><button type="reset">'+wdT('reset')+'</button><button type="submit">'+wdT('find')+'</button></div>');
 for(const child of menu.children)child.style.setProperty('display','none','important');
 menu.append(form);
 const chip=document.createElement('button');chip.className='wd-contact-chip';chip.hidden=true;bar.before(chip);
 const values=()=>Array.from(form.querySelectorAll('input')).filter(i=>i.value.trim());
 const paint=()=>toggle.classList.toggle('wd-filtered',!!values().length);
 const clear=()=>{form.reset();chip.hidden=true;paint()};
 form.oninput=paint;
 form.onsubmit=e=>{
   e.preventDefault();if(!values().length||rc.busy)return;
   const args={_adv:1};for(const i of values())args[i.name]=i.value.trim();
   chip.textContent=values().map(i=>i.parentElement.textContent+' · '+i.value.trim()).join(' · ')+' ×';
   chip.hidden=false;quick.value='';if(bar.classList.contains('open'))toggle.click();
   rc.http_post('search',args,rc.set_busy(true,'searching'))
 };
 const reset=()=>{clear();quick.value='';rc.command('reset-search');if(bar.classList.contains('open'))toggle.click()};
 chip.onclick=reset;form.querySelector('[type=reset]').onclick=e=>{e.preventDefault();reset()};
 quick.addEventListener('input',clear);
 document.querySelector('#directorylist')?.addEventListener('click',clear);
 rc.addEventListener('beforereset-search',clear)
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,menu=document.querySelector('#contact-menu ul'),wrap=document.querySelector('#contact-frame')?.parentElement;
 if(!menu||!wrap||!rc?.contact_list)return;
 const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
 const item=el('li'),a=el('a',wdT('find_duplicates'));a.href='#';a.className='search active';a.setAttribute('role','menuitem');item.append(a);menu.prepend(item);
 const pane=el('section');pane.id='wd-dupes';pane.hidden=true;wrap.append(pane);
 const titles={email:wdT('mail'),phone:wdT('phone'),name:wdT('full_name')};
 const close=()=>{pane.hidden=true;pane.replaceChildren()};
 document.querySelector('#layout-list')?.addEventListener('click',close);
 document.querySelector('#directorylist')?.addEventListener('click',close);
 const btn=(name,action)=>{const b=el('button',name);b.type='button';b.onclick=action;return b};
 const output=el('div'),choices=el('div'),status=el('p');
 function run(scope){
   if(rc.busy)return;
   const ids=rc.contact_list.get_selection();
   if(scope==='selected'&&(!ids.length||String(rc.env.source)!=='0'))return;
   for(const b of choices.children)b.classList.toggle('chosen',b.dataset.scope===scope);
   output.replaceChildren();status.textContent=wdT('searching_matches');
   rc.http_post('plugin.wdDuplicates',{_scope:scope,_ids:scope==='book'?'':ids.join(',')},rc.set_busy(true,'loading'))
 }
 a.onclick=e=>{
   e.preventDefault();const n=String(rc.env.source)==='0'?rc.contact_list.get_selection().length:0;
   const selected=btn(wdT('selected_n',{count:n}),()=>run('selected')),book=btn(wdT('all_contacts'),()=>run('book'));
   selected.disabled=!n;selected.dataset.scope='selected';book.dataset.scope='book';choices.replaceChildren(selected,book);
   const h=el('h3',wdT('dupes_title'));h.append(btn(wdT('close'),close));
   if(document.documentElement.matches('.layout-phone,.layout-small')){document.body.append(pane);requestAnimationFrame(()=>document.querySelector('.popover-overlay')?.click())}
   else wrap.append(pane);
   pane.replaceChildren(h,choices,status,output);pane.hidden=false;run(n?'selected':'book')
 };
 const groups=document.querySelector('#groupoptions-menu ul');
 if(groups){
   const shortcut=item.cloneNode(true);
   shortcut.querySelector('a').onclick=e=>{a.onclick(e)};
   groups.prepend(shortcut)
 }
 rc.addEventListener('plugin.wdDuplicates',data=>{
   if(pane.hidden)return;
   status.textContent=wdT('checked_cards',{total:data.total,matches:Object.keys(data.cards).length});
   output.replaceChildren(el('small',wdT('dupes_note')));
   for(const [key,title] of Object.entries(titles)){
     const sets=data.groups.filter(g=>g[0]===key),group=el('details');
     group.append(el('summary',title+' · '+sets.length));
     for(const [,value,ids] of sets){
       const entry=el('details');entry.append(el('summary',value+' · '+ids.length));
       for(const id of ids){
         const c=data.cards[id],r=el('article');
         r.append(el('strong',c.name||wdT('no_name')),el('div',c.email.join(', ')),el('div',c.phone.join(', ')));entry.append(r)
       }
       group.append(entry)
     }
     output.append(group)
   }
 })
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,table=document.querySelector('#contacts-table'),view=table?.closest('.scroller'),foot=document.querySelector('#layout-list .pagenav.footer');
 if(!rc?.contact_list||!view||!foot||window!==top)return;
 const nav=document.createElement('div');nav.className='wd-stream';
 nav.innerHTML='<button type="button" aria-label="'+wdT('list_start')+'">↑</button><span aria-live="polite"></span><button type="button">'+wdT('more')+'</button>';
 const [up,label,more]=nav.children;foot.append(nav);
 let page=1,total=0,token=0,pending=0,failed=false,timeout,retry;
 const near=()=>view.clientHeight&&view.scrollHeight-view.scrollTop-view.clientHeight<320;
 function paint(){
   const n=table.querySelectorAll('tr.contact').length;
   foot.classList.add('wd-streaming');
   label.textContent=total>=n?wdT('loaded_of',{n:n,total:total}):wdT('loaded',{n:n});
   up.disabled=view.scrollTop<1;more.disabled=!!pending;
   more.hidden=page>=Number(rc.env.pagecount||1)||!!total&&n>=total;
   more.textContent=pending?wdT('loading'):failed?wdT('retry'):wdT('more')
 }
 function reset(){
   clearTimeout(timeout);clearTimeout(retry);page=1;pending=0;total=0;failed=false
 }
 const clear=rc.list_contacts_clear;
 rc.list_contacts_clear=function(...args){reset();return clear.apply(this,args)};
 const counter=rc.set_rowcount;
 rc.set_rowcount=function(text,...args){
   const parts=String(text).replace(/<[^>]*>/g,'').match(/\d+/g);
   total=Number(parts?.at(-1)||0);
   return counter.call(this,text,...args)
 };
 const response=rc.http_response;
 rc.http_response=function(data){
   const tag=data?.env?.wd_append;
   if(tag&&tag!==pending){if(data.unlock)rc.set_busy(false,null,data.unlock);return}
   if(tag){clearTimeout(timeout);pending=0;page++;failed=false}
   else if(data?.action==='list'||data?.action==='search')reset();
   return response.call(this,data)
 };
 function append(auto){
   clearTimeout(retry);
   if(pending||more.hidden||auto&&(!near()||failed))return;
   if(rc.busy){retry=setTimeout(()=>append(auto),200);return}
   const env=rc.env,args={_source:env.source??'',_gid:env.group||'',_page:page+1,_wdappend:++token};
   if(env.search_request)args._search=env.search_request;
   pending=token;paint();
   timeout=setTimeout(()=>{pending=0;failed=true;paint()},30000);
   rc.http_request('list',args,rc.set_busy(true,'loading'))
 }
 let last=0;
 view.addEventListener('scroll',()=>{
   const down=view.scrollTop>last;last=view.scrollTop;up.disabled=last<1;
   if(down&&near())append(true)
 },{passive:true});
 up.onclick=()=>view.scrollTop=0;more.onclick=()=>append(false);
 rc.addEventListener('listupdate',paint);
 new MutationObserver(paint).observe(table.tBodies[0]||table,{childList:true});
 paint()
});
