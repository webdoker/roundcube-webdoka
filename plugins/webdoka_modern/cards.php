<?php
trait WdCards {
    public function wdDuplicates(){
        $r=rcmail::get_instance();
        if($r->check_request(rcube_utils::INPUT_POST)){
            $scope=$_POST['_scope']??'';
            $ids=$scope==='book'?null:array_flip(array_filter(explode(',',(string)($_POST['_ids']??'')),'ctype_digit'));
            $r->output->command('plugin.wdDuplicates',$this->wdMatches($ids));
        }
        $r->output->send();
    }
    private function wdMatches($ids){
        $groups=['email'=>[],'phone'=>[],'name'=>[]];$cards=[];$found=[];
        $norm=static fn($s)=>mb_strtolower(trim(preg_replace('/\s+/u',' ',$s)));
        foreach($this->wdRows('SELECT contact_id,name,firstname,surname,vcard FROM contacts WHERE user_id=? AND del=0',rcmail::get_instance()->user->ID) as $row){
            $id=$row['contact_id'];
            if($ids!==null&&!isset($ids[$id]))continue;
            $cards[$id]=['name'=>$row['name'],'email'=>[],'phone'=>[]];
            $first=$norm($row['firstname']??'');$last=$norm($row['surname']??'');
            if($first!==''&&$last!=='')$groups['name'][$first.' '.$last][$id]=true;
            foreach($this->wdLines($row['vcard']??'') as $line){
                if(!preg_match('/^(?:[\w-]+\.)?(TEL|EMAIL)[;:]/i',$line))continue;
                [, $type,$value]=$this->wdPart($line);
                $v=trim($this->wdPlain($value));
                if($type==='EMAIL'){
                    $key=$norm($v);$kind='email';
                    if(!filter_var($key,FILTER_VALIDATE_EMAIL))continue;
                }else{
                    $key=preg_replace('/\D/','',$v);$kind='phone';
                    if(strlen($key)<7)continue;
                    if(strlen($key)===11&&$key[0]==='8'&&!str_starts_with($v,'+'))$key='7'.substr($key,1);
                }
                $groups[$kind][$key][$id]=true;
                $cards[$id][$kind][]=$v;
            }
        }
        $out=[];
        foreach($groups as $kind=>$sets)foreach($sets as $key=>$members){
            if(count($members)<2)continue;
            $found+=$members;
            $out[]=[$kind,(string)$key,array_keys($members)];
        }
        return ['total'=>count($cards),'groups'=>$out,'cards'=>(object)array_intersect_key($cards,$found)];
    }

    private function wdRows($sql,...$params) {
        $db=rcmail::get_instance()->get_dbh();
        $result=$db->query($sql,...$params);
        if (!$result) throw new RuntimeException('Contacts unavailable');
        while ($row=$db->fetch_assoc($result)) yield $row;
    }
    private function wdRaw($id) {
        $r=rcmail::get_instance();
        foreach ($this->wdRows('SELECT vcard FROM contacts WHERE user_id=? AND contact_id=? AND del=0',$r->user->ID,(int)$id) as $row) return $row['vcard'];
        throw new RuntimeException('Contact not found');
    }
    private function wdCounts(){
        $out=[];
        foreach($this->wdRows('SELECT g.contactgroup_id AS gid, count(c.contact_id) AS n FROM contactgroups g LEFT JOIN contactgroupmembers m ON m.contactgroup_id=g.contactgroup_id LEFT JOIN contacts c ON c.contact_id=m.contact_id AND c.user_id=g.user_id AND c.del=0 WHERE g.user_id=? AND g.del=0 GROUP BY g.contactgroup_id',rcmail::get_instance()->user->ID) as $row)$out[$row['gid']]=(int)$row['n'];
        foreach($this->wdRows('SELECT count(*) AS n FROM contacts WHERE user_id=? AND del=0',rcmail::get_instance()->user->ID) as $row)$out['book']=(int)$row['n'];
        return (object)$out;
    }
    public function wdGroupCounts(){
        $r=rcmail::get_instance();
        if($r->check_request(rcube_utils::INPUT_POST))$r->output->command('plugin.wdGroupCounts',$this->wdCounts());
        $r->output->send();
    }
    private function wdLines($raw){
        return preg_split('/\r?\n/',preg_replace('/\r?\n[ \t]/','',trim($raw)));
    }
    private function wdPart($line){
        preg_match('/^(?:([\w-]+)\.)?([\w-]+)(?:;[^:]*)?:(.*)$/sD',$line,$m);
        return [strtolower($m[1]??''),strtoupper($m[2]??''),$m[3]??''];
    }
    private function wdPlain($v){
        return preg_replace_callback('/\\\\([nN,;\\\\])/',fn($m)=>in_array($m[1],['n','N'])?"\n":$m[1],$v);
    }
    private function wdQuote($v){
        if(!is_string($v)||strlen($v)>8192||str_contains($v,chr(0)))throw new Exception();
        return strtr($v,["\r\n"=>'\\n',"\r"=>'\\n',"\n"=>'\\n','\\'=>'\\\\',','=>'\\,',';'=>'\\;']);
    }
    private const WD_TYPES=['X-ABDATE'=>'type_date','X-SOCIALPROFILE'=>'type_social','X-ICQ'=>'ICQ','X-AIM'=>'AIM','X-TELEGRAM'=>'Telegram','X-WHATSAPP'=>'WhatsApp','X-WD-FIELD'=>'type_custom','X-ABRELATEDNAMES'=>'type_relation','X-WD-ORIGINAL-EMAIL'=>'type_original_email'];
    private function wdTypeName($key){
        $name=self::WD_TYPES[$key]??$key;
        return str_starts_with($name,'type_')?$this->gettext($name):$name;
    }
    private function wdExtra($raw){
        $labels=[];$result=[];$lines=$this->wdLines($raw);
        foreach($lines as $l){
            [$g,$k,$v]=$this->wdPart($l);
            if($g&&$k==='X-ABLABEL')$labels[$g]=$this->wdPlain($v);
        }
        foreach($lines as $i=>$l){
            [$g,$k,$v]=$this->wdPart($l);
            $field=isset(self::WD_TYPES[$k])?$this->wdTypeName($k):null;
            $kind=['EMAIL'=>$this->gettext('kind_email'),'TEL'=>$this->gettext('kind_phone'),'URL'=>$this->gettext('kind_url'),'ADR'=>$this->gettext('kind_address'),'IMPP'=>$this->gettext('kind_im')][$k]??null;
            if(!$field&&!$kind)continue;
            $title=$labels[$g]??'';
            if(!$title&&$k==='X-SOCIALPROFILE'&&preg_match('/;type=([^;:]+)/i',$l,$m))$field.=' · '.$m[1];
            $result[]=['id'=>$i,'type'=>$k,'name'=>$field?:$kind,'label'=>$title,'value'=>$this->wdPlain($v),'native'=>(bool)$kind];
        }
        return $result;
    }
    public function wdCardPage($args){
        $r=rcmail::get_instance();$o=$r->output;
        $o->set_env('wd_book_counts',$this->wdCounts());
        $id=$o->get_env('cid');
        if((string)$o->get_env('source')==='0'||$r->action==='add'){
            try{
                $raw=$id?$this->wdRaw($id):'';
                $types=[];
                foreach(array_keys(self::WD_TYPES) as $key)$types[$key]=$this->wdTypeName($key);
                $o->set_env('wd_card_data',['hash'=>hash('sha256',$raw),'fields'=>$this->wdExtra($raw),'types'=>$types]);
            }catch(Throwable $e){}
        }
        return $args;
    }
    private function wdPatch($old,$new,$patch){
        $lines=$this->wdLines($old?:$new);
        $seq=0;
        $next=function()use(&$seq,$old){do{$g='item'.(++$seq);}while(stripos($old,$g.'.')!==false);return $g;};
        $extras=[];
        foreach($patch['fields']??[] as $f){
            $k=$f['type'];$title=$this->wdQuote($f['label']);$val=$this->wdQuote($f['value']);
            if($f['id']===null){
                if(!isset(self::WD_TYPES[$k])||$val==='')continue;
                $g=$next();$extras[]="$g.$k:$val";
                if($title!=='')$extras[]="$g.X-ABLabel:$title";
                continue;
            }
            $i=(int)$f['id'];[$g,$prop,$v]=$this->wdPart($lines[$i]??'');
            if($prop!==$k||(!isset(self::WD_TYPES[$k])&&!in_array($k,['TEL','EMAIL','ADR','URL','IMPP'])))throw new Exception();
            if(isset(self::WD_TYPES[$k])){
                if($val==='')unset($lines[$i]);
                elseif($this->wdPlain($v)!==$f['value'])$lines[$i]=explode(':',$lines[$i],2)[0].':'.$val;
            }
            if($g){
                foreach($lines as $j=>$l)if(array_slice($this->wdPart($l),0,2)===[$g,'X-ABLABEL'])unset($lines[$j]);
            }
            if($title!==''&&isset($lines[$i])){
                if(!$g){$g=$next();$lines[$i]=$g.'.'.$lines[$i];}
                $extras[]="$g.X-ABLabel:$title";
            }
        }
        $map=['N'=>['surname','firstname','middlename','prefix','suffix'],'FN'=>['name','surname','firstname','middlename','prefix','suffix'],'TEL'=>['phone'],'EMAIL'=>['email'],'ADR'=>['address','street','locality','zipcode','region','country'],'ORG'=>['organization','department'],'TITLE'=>['jobtitle'],'URL'=>['website'],'BDAY'=>['birthday'],'NICKNAME'=>['nickname'],'NOTE'=>['notes'],'IMPP'=>['im'],'PHOTO'=>['photo'],'X-ANNIVERSARY'=>['anniversary']];
        $dirty=$patch['dirty']??[];
        foreach($map as $key=>$names){
            if(!$old||!array_intersect($names,$dirty))continue;
            $fresh=[];$previous=[];
            foreach($this->wdLines($new) as $l)if($this->wdPart($l)[1]===$key)$fresh[]=$l;
            foreach($lines as $i=>$l)if($this->wdPart($l)[1]===$key)$previous[$i]=$l;
            foreach($previous as $i=>$l){
                [$g,,$v]=$this->wdPart($l);
                foreach($fresh as $j=>$replacement){
                    if($this->wdPart($replacement)[2]!==$v)continue;
                    if(in_array('subtype_'.$names[0],$dirty,true))$lines[$i]=($g?$g.'.':'').preg_replace('/^item\d+\./i','',$replacement);
                    unset($previous[$i],$fresh[$j]);break;
                }
            }
            foreach($previous as $i=>$l){
                [$g]=$this->wdPart($l);
                if($fresh)$lines[$i]=($g?$g.'.':'').preg_replace('/^item\d+\./i','',array_shift($fresh));
                else{
                    unset($lines[$i]);
                    if($g)foreach($lines as $j=>$line)if($this->wdPart($line)[0]===$g&&in_array($this->wdPart($line)[1],['X-ABLABEL','X-ABADR']))unset($lines[$j]);
                }
            }
            foreach($fresh as $l)$extras[]=$l;
        }
        if(strtoupper(trim(end($lines)))!=='END:VCARD')throw new Exception();
        array_pop($lines);
        return implode("\r\n",array_merge($lines,$extras,['END:VCARD','']));
    }
    public function wdCardSave($a){
        $r=rcmail::get_instance();
        if(!empty($a['abort'])||(string)$a['source']!=='0'||$r->action!=='save')return $a;
        $db=$r->get_dbh();$tx=false;$a['abort']=true;$a['result']=false;
        try{
            $id=(int)($a['id']??0);
            $patch=json_decode($_POST['_wdcard']??'',true,10,JSON_THROW_ON_ERROR);
            if(!is_array($patch)||!($tx=$db->startTransaction()))throw new Exception();
            $old=$id?$this->wdRaw($id):'';
            if(!hash_equals(hash('sha256',$old),$patch['hash']))throw new Exception();
            $book=new rcube_contacts($db,$r->user->ID);
            if($id){
                if(!$book->update($id,$a['record']))throw new Exception();
            }else{
                $id=$book->insert($a['record']);if(!$id)throw new Exception();
            }
            $new=$this->wdRaw($id);
            $merged=$this->wdPatch($old,$new,$patch);
            if(!$db->query('UPDATE contacts SET vcard=? WHERE user_id=? AND contact_id=? AND del=0',$merged,$r->user->ID,$id)||$this->wdRaw($id)!==$merged)throw new Exception();
            if(!$db->endTransaction())throw new Exception();
            $tx=false;
            $a['result']=isset($a['id'])?true:$id;
        }catch(Throwable $e){
            if($tx)$db->rollbackTransaction();
            error_log('WD cards '.get_class($e).' line '.$e->getLine());
            $a['message']=$this->gettext('card_save_failed');
        }
        return $a;
    }
    public function wdCardExport($a){
        $r=rcmail::get_instance();
        if(!empty($a['abort'])||empty($a['result']->records))return $a;
        $src=(string)($_GET['_source']??'');
        $cards=[];$groups=[];
        foreach($this->wdRows('SELECT contact_id,vcard FROM contacts WHERE user_id=? AND del=0',$r->user->ID) as $row)$cards[$row['contact_id']]=$row['vcard'];
        foreach($this->wdRows('SELECT m.contact_id,g.name FROM contactgroupmembers m JOIN contactgroups g USING(contactgroup_id) WHERE g.user_id=? AND g.del=0',$r->user->ID) as $row)$groups[$row['contact_id']][]=$row['name'];
        $out=[];
        foreach($a['result']->records as $row){
            $id=$row['ID'];
            if((string)($row['sourceid']??$src)==='0'&&!empty($cards[$id])){
                $lines=$this->wdLines($cards[$id]);
                if(strtoupper(trim(end($lines)))!=='END:VCARD')return $a;
                array_pop($lines);
                if(isset($groups[$id]))$lines[]='CATEGORIES:'.implode(',',array_map([$this,'wdQuote'],$groups[$id]));
                $lines[]='END:VCARD';
                $out[]=implode("\r\n",$lines);
            }elseif(isset($row['sourceid'])&&!empty($row['vcard']))$out[]=$row['vcard'];
            else return $a;
        }
        $r->output->header('Content-Type: text/vcard; charset=UTF-8');
        $r->output->header('Content-Disposition: attachment; filename="contacts.vcf"');
        foreach($out as $vc)echo rcube_vcard::rfc2425_fold(trim($vc))."\r\n";
        $a['abort']=true;return $a;
    }
}
