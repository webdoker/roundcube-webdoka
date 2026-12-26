<?php
if (($_SESSION['language'] ?? '') === 'ru_RU') {
    $r->load_language(null, [], [
        'collectedrecipients' => 'Недавние получатели',
        'trustedsenders' => 'Доверенные отправители',
    ]);
}
$r->output->set_env('wd_modern_ui', true);
$r->output->set_env('wd_account_email', $r->user->get_username());
