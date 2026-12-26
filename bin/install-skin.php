<?php

$source = dirname(__DIR__) . '/skin';
$roundcube = defined('INSTALL_PATH') ? INSTALL_PATH : dirname(__DIR__, 3);
$target = rtrim($roundcube, '/') . '/skins/webdoka_modern';

if (!is_dir($source)) {
    throw new RuntimeException('Webdoka Modern skin files are missing.');
}

$skins = dirname($target);
if (!is_dir($skins) || !is_writable($skins)) {
    throw new RuntimeException('Cannot write the Roundcube skins directory.');
}

$copy = static function (string $from, string $to) use (&$copy): void {
    if (!is_dir($to) && !mkdir($to, 0755, true) && !is_dir($to)) {
        throw new RuntimeException('Cannot create ' . $to);
    }

    foreach (scandir($from) ?: [] as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }

        $src = $from . '/' . $item;
        $dst = $to . '/' . $item;
        if (is_dir($src)) {
            $copy($src, $dst);
            continue;
        }
        if (!copy($src, $dst)) {
            throw new RuntimeException('Cannot install skin file ' . $item);
        }
    }
};

$copy($source, $target);
echo "Installed skin webdoka_modern\n";
