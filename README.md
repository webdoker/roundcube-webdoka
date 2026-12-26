# Webdoka Modern

Бета-оформление и плагин для Roundcube 1.6.22.

Скин `webdoka_modern` и плагин `webdoka_modern` ставятся вместе. Плагин включает интерфейс Modern, цветные ярлыки, поиск по адресу, карточки контактов и блокировку отправителя.

## Что нужно

- Roundcube 1.6.22 и тема Elastic. Поиск по контактам подменяет обработчики только этой сборки: на другой версии остаётся штатный поиск.
- Плагин `managesieve`, если нужна блокировка отправителя и ярлыки через фильтры. Подключение рассчитано на ManageSieve по TLS.
- Для раздела «Почтовый ящик» нужна панель Mailu по адресу `/admin/`. Без Mailu этот раздел не появляется, остальная почта работает.

Это бета. Интерфейс на русском.

## Установка

Скопируйте каталоги из архива:

```text
skins/webdoka_modern    ->  <roundcube>/skins/webdoka_modern
plugins/webdoka_modern  ->  <roundcube>/plugins/webdoka_modern
```

В `config/config.inc.php`:

```php
$config['skin'] = 'webdoka_modern';
$config['plugins'][] = 'webdoka_modern';
```

Плагин `managesieve` должен быть включён раньше, если используются блокировка и ярлыки.

После входа откройте настройки, раздел оформления: цвет и логотип. Логотип Webdoka уже лежит в скине, отдельно загружать его не нужно.

## Лицензия

Оформление основано на Elastic, автор Aleksander Machniak. Лицензия оформления: [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Авторы указаны в `skins/webdoka_modern/beta-credits.html`.
