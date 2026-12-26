<?php
trait WdBlock {
 private function wdRule($v,$date){
    $part=str_contains($v,'@')?'': ' :domain';
    return "# rule:[WD Block $date $v]\r\nif allof (address$part :is \"from\" \"$v\")\r\n{\r\n\tfileinto \"Junk\";\r\n\tstop;\r\n}\r\n";
 }
 private function wdValid($v){
    $domain=substr(strrchr('@'.$v,'@'),1);
    return strlen($v)<=254 && preg_match('/^(?:[a-z0-9._%+\x27-]+@)?[a-z0-9.-]+$/D',$v)
      && str_contains($domain,'.') && !filter_var($domain,FILTER_VALIDATE_IP)
      && filter_var($domain,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME)
      && (!str_contains($v,'@')||filter_var($v,FILTER_VALIDATE_EMAIL));
 }
 public function wdBlockAction(){
   $r=rcmail::get_instance();$out=['ok'=>false];$stage='request';
   try{
    if($_SERVER['REQUEST_METHOD']!=='POST'||!$r->check_request(rcube_utils::INPUT_POST))throw new Exception();
    $op=$_POST['_op']??'';$v=strtolower(trim($_POST['_value']??''));
    if (!in_array($op, ['list','add','remove','enable','disable'], true)
        || (in_array($op, ['add','remove'], true) && !$this->wdValid($v))) {
        throw new Exception();
    }
    $stage='connect';
    require_once dirname(__DIR__).'/managesieve/lib/Roundcube/rcube_sieve.php';
    [$host,$scheme,$port]=rcube_utils::parse_host_uri($r->config->get('managesieve_host'));
    if($scheme!=='tls')throw new Exception();
    $opt=$r->config->get('managesieve_conn_options',[]);
    rcube_utils::parse_socket_options($opt,$host);
    $s=new rcube_sieve($r->user->get_username(),$r->get_user_password(),$host,$port,null,true,[],false,null,null,$opt);
    if($s->error())throw new Exception();
    $stage='active';$scripts = $s->get_scripts();
    if (!is_array($scripts) || $s->error()) throw new Exception();
    $active = $s->get_active();
    $empty = !$scripts && !$active && !$s->error();
    $name = 'roundcube';
    $inactive = !$empty && $active !== $name;
    if ($inactive && (!in_array($name, $scripts, true) || !in_array($op, ['list','enable'], true))) throw new Exception();
    $raw = $empty ? "require [\"fileinto\"];\r\n" : $s->get_script($name);
    if (!is_string($raw)) throw new Exception();
    $original = $raw;
    $raw = rtrim(str_replace("\r\n", "\n", $raw), "\n");
    $raw = str_replace("\n", "\r\n", $raw) . "\r\n";
    if(!is_string($raw)||!preg_match('/\Arequire \[[^\r\n]*"fileinto"[^\r\n]*\];\r?\n/',$raw,$h))throw new Exception();
    $stage='rules';$items=[];
    preg_match_all('/^# rule:\[WD Block ([0-9-]{10}) ([^\r\n\]]+)\]/m',$raw,$matches,PREG_SET_ORDER);
    $rules = $enabled = $disabled = [];
    foreach ($matches as [, $date, $value]) {
        if (!$this->wdValid($value) || isset($items[$value])) throw new Exception();
        $on = $this->wdRule($value, $date);
        $off = str_replace("\nif allof", "\nif false # allof", $on);
        $current = str_contains($raw, $on) ? $on : $off;
        if (!str_contains($raw, $current)) throw new Exception();
        $rules[$value] = $current;
        $enabled[$off] = $on;
        $disabled[$on] = $off;
        $items[$value] = $date;
    }
    $canEnable = !$inactive || (!$active && trim(str_replace(array_values($rules), '', $raw)) === 'require ["fileinto"];');
    if ($op === 'add' && $rules && !array_intersect($rules, array_keys($disabled))) {
        $stage = 'paused';
        throw new Exception();
    }
    $new = $raw;
    if ($op === 'enable' || $op === 'disable') {
        if (!$rules || !$canEnable) throw new Exception();
        $new = strtr($raw, $op === 'enable' ? $enabled : $disabled);
    }
    if($op==='add'&&!isset($items[$v])){
      $items[$v]=gmdate('Y-m-d',time()+10800);
      $new=$h[0].$this->wdRule($v,$items[$v]).substr($raw,strlen($h[0]));
    }elseif($op==='remove'&&isset($items[$v])){
      $new=str_replace($rules[$v],'',$raw);unset($items[$v]);
    }
    if($new!==$raw){
      $stage='save';
      if(($empty ? ($s->get_scripts() !== [] || $s->error()) : ($s->get_active() !== $active || $s->get_script($name) !== $original))||!$s->save_script($name,rtrim($new,"\r\n"))||rtrim((string)$s->get_script($name),"\r\n")!==rtrim($new,"\r\n"))throw new Exception();
    }
    if ($empty && $op === 'add' && !$s->activate($name)) throw new Exception();
    $out=['ok'=>true,'items'=>(object)$items,'op'=>$op,'value'=>$v];
    if ($inactive && $op === 'enable') {
        if (rtrim((string)$s->get_script($name)) !== rtrim($new) || !$s->activate($name)) throw new Exception();
        $inactive = false;
    }
    $out['inactive'] = $inactive;
    $out['canEnable'] = $canEnable;
    $out['enabledCount'] = $inactive ? 0 : count(array_filter(array_keys($disabled), fn($rule) => str_contains($new, $rule)));
    if ($op === 'add' && !isset($rules[$v])) $out['enabledCount']++;
    if($op==='add'&&($_POST['_history']??'')==='1'){
      try{
        $ids=$r->storage->search('INBOX','FROM "'.$v.'"')->get();
        if(count($ids)>201)throw new Exception();
        $move=[];
        foreach($ids as $uid){
          if((string)$uid===($_POST['_skip']??''))continue;
          $header=$r->storage->get_message_headers($uid,'INBOX');
          $from=rcube_mime::decode_address_list($header->from??'',1,false);
          $addr=strtolower($from[1]['mailto']??'');
          if($addr===$v||str_ends_with($addr,'@'.$v))$move[]=$uid;
        }
        if(count($move)>200||($move&&!$r->storage->move_message($move,'Junk','INBOX')))throw new Exception();
        $out['history']='Перемещено прежних писем: '.count($move);
      }catch(Throwable $err){$out['history']='Правило сохранено. Проверьте прежние письма вручную (лимит 200).';}
    }
   }catch(Throwable $e){$out['stage']=$stage;error_log('WD block '.$stage.' '.get_class($e).' line '.$e->getLine());}
   $r->output->command('plugin.wdBlockResult',$out);$r->output->send();
 }
}
