<?php
require_once __DIR__.'/labels.php';
require_once __DIR__.'/block.php';
require_once __DIR__.'/cards.php';
class webdoka_modern extends rcube_plugin {
    use WebdokaLabels, WdBlock, WdCards;
    private $beta=false;
    private const COLORS=['#125bdc'=>'color_blue','#08766b'=>'color_teal','#6941c6'=>'color_violet','#ad345f'=>'color_crimson','#ad490e'=>'color_terracotta','#40516b'=>'color_graphite'];
    public function init() {
        $r=rcmail::get_instance();
        if (!$r->user || !$r->user->get_username() || $r->config->get('skin') !== 'webdoka_modern') return;
        $this->add_texts('localization/', true);
        require __DIR__ . '/pilot.php';
        $this->beta=true;
        if($r->task==='mail')$this->register_action('plugin.wdLookup',[$this,'wdLookup']);
        if($r->task==='mail')$this->register_action('plugin.wdSignature',[$this,'wdCreateSignature']);
        if($r->task==='mail' && $r->action==='compose' && (int)$r->config->get('reply_mode')===0)$r->config->set('reply_mode',1);
        if($r->task==='addressbook'){
            // Use the adapted search handlers only for the matching Roundcube build.
            $hashes = ['list'=>'33bf1d595b84c9fb5be5716695885810074b7fe6837e3a9d81f4a617e1d41ae5','search'=>'48121a4544b1cdc30f926e749af1f3b2603d53cc0a748fd443df41207ab2bf61'];
            if (isset($hashes[$r->action]) && ($r->action==='search' || !empty($_GET['_search']))) {
                $file = $r->action.'.php';
                $core = dirname(__DIR__,2).'/program/actions/contacts/'.$file;
                if (!class_exists('rcmail_action_contacts_'.$r->action,false)
                    && is_file($core) && hash_file('sha256',$core)===$hashes[$r->action]) {
                    require_once __DIR__.'/search_view/unique.php';
                    require_once __DIR__.'/search_view/'.$file;
                }
            }
            if($r->action==='list'){
                if(!empty($_GET['_wdappend']))$r->output->set_env('wd_append',(int)$_GET['_wdappend']);
                elseif(empty($_GET['_page']))$_GET['_page']=1;
            }
            if(!$r->action && empty($_GET['_page']))$_SESSION['page']=1;
            if($r->action==='list' && ($_GET['_wdall']??'')==='1' && (string)($_GET['_source']??'')==='0' && empty($_GET['_search'])){
                $r->config->set('addressbook_pagesize',99999);
                $r->output->set_env('wd_select_loaded',true);
            }
            $this->include_script('cards.js');
            $this->include_stylesheet('cards.css');
            $this->add_hook('render_page',[$this,'wdCardPage']);
            $this->add_hook('contact_update',[$this,'wdCardSave']);
            $this->add_hook('contact_create',[$this,'wdCardSave']);
            $this->add_hook('addressbook_export',[$this,'wdCardExport']);
            $this->register_action('plugin.wdDuplicates',[$this,'wdDuplicates']);
            $this->register_action('plugin.wdGroupCounts',[$this,'wdGroupCounts']);
        }
        $this->register_action('plugin.wdBlock',[$this,'wdBlockAction']);
        $r->output->set_env('wd_labels',$this->labels());
        $this->register_action('plugin.wdLabels',[$this,'labelAction']);
        $this->add_hook('preferences_list',[$this,'fields']);
        $this->add_hook('preferences_save',[$this,'save']);
        $this->add_hook('render_page',[$this,'render']);
    }
    public function render($a) {
        rcmail::get_instance()->output->set_env('wd_available', true);
        $r=rcmail::get_instance();
        $r->output->set_env('wd_site',$r->config->get('wd_site','https://webdoka.ru/'));
        $r->output->set_env('wd_style',[$r->config->get('wd_color','#125bdc'),$r->config->get('wd_logo','')]);
        return $a;
    }
    public function wdLookup(){
        $r=rcmail::get_instance();
        $email=mb_strtolower(trim((string)($_POST['_email']??'')));
        $matches=[];
        if($r->check_request(rcube_utils::INPUT_POST)&&strlen($email)<=320&&str_contains($email,'@')){
            foreach($this->wdRows("SELECT contact_id,name,email,vcard FROM contacts WHERE user_id=? AND del=0 AND instr(lower(email),?)>0",$r->user->ID,$email) as $row){
                $fields=['id'=>(int)$row['contact_id'],'name'=>$row['name'],'phone'=>[],'org'=>''];$hit=false;
                foreach($this->wdLines($row['vcard']??'') as $line){
                    [, $k,$v]=$this->wdPart($line);
                    if($k==='EMAIL'&&mb_strtolower(trim($v))===$email)$hit=true;
                    if($k==='TEL')$fields['phone'][]=$this->wdPlain($v);
                    if($k==='ORG')$fields['org']=trim($this->wdPlain($v),';');
                }
                if($hit)$matches[]=$fields;
            }
        }
        $r->output->command('plugin.wdLookup',['email'=>$email,'items'=>$matches]);
        $r->output->send();
    }
    public function wdCreateSignature(){
        $r=rcmail::get_instance();
        $id=(int)($_POST['_iid']??0);
        $text=trim(str_replace("\r","",(string)($_POST['_signature']??'')));
        $data=['id'=>$id,'ok'=>false];
        if($r->check_request(rcube_utils::INPUT_POST)&&$id>0&&$text!==''&&strlen($text)<=16000&&$text!=='0'){
            $db=$r->get_dbh();
            $html=(new rcube_text2html($text,false))->get_html();
            $q=$db->query("UPDATE identities SET signature=?,html_signature=0,changed=".$db->now()." WHERE user_id=? AND identity_id=? AND del=0 AND (signature IS NULL OR signature='')",$text,$r->user->ID,$id);
            if($q&&$db->affected_rows()===1){
                if($r->config->get('sig_separator')&&!preg_match('/^--[ -]\\r?\\n/m',$text)){
                    $text="-- \n".$text;$html="-- <br>".$html;
                }
                $data+=['text'=>$text,'html'=>$html];$data['ok']=true;
            }
        }
        $r->output->command('plugin.wdSignature',$data);
        $r->output->send();
    }
    public function fields($a) {
        if ($a['section']!=='general') return $a;
        $c=rcmail::get_instance()->config;
        $colors='';
        foreach(self::COLORS as $hex=>$key) {
            $name=htmlspecialchars($this->gettext($key),ENT_QUOTES,'UTF-8');
            $checked=$hex===$c->get('wd_color','#125bdc')?' checked':'';
            $colors.="<label title='$name' style='margin:5px'><input type='radio' name='_wd_color' value='$hex' aria-label='$name' style='accent-color:$hex;width:22px;height:22px;vertical-align:middle'$checked> <span style='color:$hex'>$name</span></label> ";
        }
        $t=fn($key)=>htmlspecialchars($this->gettext($key),ENT_QUOTES,'UTF-8');
        $a['blocks']['wd_style']=['name'=>$this->gettext('appearance'),'options'=>[
          'wd_version'=>['title'=>$this->gettext('ui_version'),'content'=>$this->gettext('ui_version_text')],
          'wd_color'=>['title'=>$this->gettext('ui_color'),'content'=>$colors],
          'wd_logo'=>['title'=>$this->gettext('logo'),'content'=>'<div id="wd-custom"><img alt="'.$t('logo_alt').'" width="92" height="92" style="object-fit:contain"><input type="hidden" name="_wd_logo" value="keep"><input type="file" accept="image/png,image/jpeg" aria-label="'.$t('upload_logo').'" style="display:block;max-width:100%"><small role="status">'.$t('logo_hint').'</small><div style="margin-top:10px"><button type="button" class="btn btn-secondary" data-mode="hide">'.$t('hide').'</button> <button type="button" class="btn btn-secondary" data-mode="default">'.$t('restore_logo').'</button></div><p style="margin-top:10px">'.$t('logo_reload').'</p></div>'],
          'wd_site'=>['title'=>'<label for="wd-site">'.$t('site_link').'</label>','content'=>'<input id="wd-site" class="form-control" style="width:100%;max-width:440px" type="url" name="_wd_site" maxlength="2048" placeholder="https://webdoka.ru/" value="'.htmlspecialchars($c->get('wd_site','https://webdoka.ru/'),ENT_QUOTES,'UTF-8').'"><small style="display:block">'.$t('site_help').'</small>']
        ]];
        return $a;
    }
    public function save($a) {
        if ($a['section']!=='general'||!isset($_POST['_wd_color'])) return $a;
        if (isset($_POST['_wd_site'])) {
            if (!is_string($_POST['_wd_site'])) return ['abort'=>true]+$a;
            $url=trim($_POST['_wd_site']);
            if ($url==='') $url='https://webdoka.ru/';
            $parts=parse_url($url);
            if (strlen($url)>2048 || !filter_var($url,FILTER_VALIDATE_URL) || !in_array(strtolower($parts['scheme']??''),['http','https'],true) || empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) || str_contains($url,chr(92))) {
                return ['abort'=>true,'message'=>$this->gettext('site_invalid')]+$a;
            }
            $a['prefs']['wd_site']=$url;
        }
        $color=$_POST['_wd_color'];
        $logo=$_POST['_wd_logo']??'keep';
        if (!is_string($color)||!isset(self::COLORS[$color])||!is_string($logo)) return ['abort'=>true]+$a;
        $a['prefs']['wd_color']=$color;
        if ($logo==='keep') return $a;
        if ($logo==='hide'||$logo==='default') $a['prefs']['wd_logo']=$logo==='hide'?'hide':'';
        else {
            if (strlen($logo)>360000||!str_starts_with($logo,'data:image/png;base64,')) return ['abort'=>true]+$a;
            $raw=base64_decode(substr($logo,22),true);
            $size=$raw?@getimagesizefromstring($raw):false;
            if (!$size||$size[2]!==IMAGETYPE_PNG||max($size[0],$size[1])>240||!($im=@imagecreatefromstring($raw))) return ['abort'=>true]+$a;
            imagesavealpha($im,true);ob_start();imagepng($im);
            $a['prefs']['wd_logo']='data:image/png;base64,'.base64_encode(ob_get_clean());
        }
        return $a;
    }
}
