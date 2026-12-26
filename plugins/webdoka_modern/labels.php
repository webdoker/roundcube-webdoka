<?php
trait WebdokaLabels {
    private function labels() {
        $saved=rcmail::get_instance()->config->get('wd_labels_v2');
        if (is_array($saved)) return $saved;
        $ru=str_starts_with((string)($_SESSION['language'] ?? ''), 'ru');
        return $ru ? [
            'WD_RED'=>['Важно','#cd3346',false], 'WD_ORANGE'=>['Требует ответа','#c95111',false],
            'WD_AMBER'=>['Ожидаю ответа','#c09208',false], 'WD_GREEN'=>['Выполнено','#168155',false],
            'WD_BLUE'=>['Клиенты','#155bd4',false], 'WD_PURPLE'=>['Финансы','#8144cd',false],
        ] : [
            'WD_RED'=>['Important','#cd3346',false], 'WD_ORANGE'=>['Needs reply','#c95111',false],
            'WD_AMBER'=>['Waiting for reply','#c09208',false], 'WD_GREEN'=>['Done','#168155',false],
            'WD_BLUE'=>['Clients','#155bd4',false], 'WD_PURPLE'=>['Finance','#8144cd',false],
        ];
    }

    public function labelAction() {
        $r=rcmail::get_instance();
        $tags=$this->labels();
        $out=['ok'=>false];
        try {
            if ($_SERVER['REQUEST_METHOD']!=='POST' || !$r->check_request(rcube_utils::INPUT_POST)) throw new Exception();
            $req=json_decode($_POST['_data']??'',true,8,JSON_THROW_ON_ERROR);
            $op=$req['op']??'';
            $id=$req['id']??'';
            if ($op==='create') $id='WD_'.strtoupper(bin2hex(random_bytes(6)));
            elseif (!isset($tags[$id])) throw new Exception();
            if ($op==='mark') {
                $rows=$req['rows']??[];
                if (!$rows || !is_array($rows) || count($rows)>1000) throw new Exception();
                $folders=$r->storage->list_folders_subscribed('','*','mail',null,true);
                $groups=[];
                foreach ($rows as [$box,$uid]) {
                    if (!in_array($box,$folders,true)||!preg_match('/^[1-9][0-9]{0,9}$/D',(string)$uid)) throw new Exception();
                    $groups[$box][]=$uid;
                }
                foreach ($groups as $box=>$ids) {
                    if (!$r->storage->set_flag(implode(',',$ids),($req['on']?'':'UN').$id,(string)$box)) throw new Exception();
                }
            } elseif ($op==='count') {
                $folders=$r->storage->list_folders_subscribed('','*','mail',null,true);
                $keys=array_keys($tags);
                $out['counts']=array_fill_keys($keys,0);
                $criteria=str_repeat('OR ',count($keys)-1).'KEYWORD '.implode(' KEYWORD ',$keys);
                foreach ($folders as $folder) {
                    $ids=$r->storage->search_once($folder,$criteria)->get();
                    foreach (array_chunk($ids,500) as $chunk) {
                        foreach ($r->storage->list_flags($folder,implode(',',$chunk)) as $flags) {
                            if (!empty($flags['DELETED'])) continue;
                            foreach (array_intersect_key($flags,$tags) as $key=>$enabled) {
                                if ($enabled) ++$out['counts'][$key];
                            }
                        }
                    }
                }
            } else {
                if ($op==='delete') unset($tags[$id]);
                elseif ($op==='edit'||$op==='create') {
                    $name=trim($req['name']??'');
                    $color=$req['color']??'';
                    if (!preg_match('/^[^\x00-\x1f<>]{1,40}$/uD',$name)||!preg_match('/^#[a-f0-9]{6}$/iD',$color)) throw new Exception();
                    foreach($tags as $k=>$t) if($k!==$id && mb_strtolower($t[0])===mb_strtolower($name)) throw new Exception();
                    $tags[$id]=[$name,$color,!empty($req['hidden'])];
                } else throw new Exception();
                if (count($tags)>50||!$r->user->save_prefs(['wd_labels_v2'=>$tags])) throw new Exception();
                $out['tags']=$tags;
            }
            $out['ok']=true;
        } catch(Throwable $e) {
            $out['ok']=false;
        }
        $out['seq']=(int)($_POST['_seq']??0);
        $r->output->command('plugin.wdResult',$out);
        $r->output->send();
    }
}
