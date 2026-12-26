window.wdT=function(key,vars){
 const rc=window.rcmail;
 let text=key;
 if(rc&&typeof rc.gettext==='function'){
   const got=rc.gettext(key,'webdoka_modern');
   if(got&&got!==key)text=got;
 }
 if(vars)for(const [name,value] of Object.entries(vars))text=text.split('$'+name).join(String(value));
 return text;
};
