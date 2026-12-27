# Webdoka Modern

[English](README.md) | **Русский**

Бета-скин и плагин для Roundcube 1.6.22.

Скин `webdoka_modern` и плагин `webdoka_modern` ставятся вместе. Плагин включает интерфейс Modern, цветные ярлыки, поиск по адресу, карточки контактов и блокировку отправителя.

Интерфейс следует языку, выбранному в Roundcube. В комплекте русский и английский. Остальные языки Roundcube оставляют стандартные экраны и показывают подписи Modern на английском.

## Скриншоты

На скриншотах английский интерфейс.

Входящие и просмотр письма:

![Входящие и просмотр письма](docs/screenshots/inbox-en.png)

Окно нового письма:

![Окно нового письма](docs/screenshots/compose-en.png)

Расширенный поиск:

![Расширенный поиск](docs/screenshots/search-en.png)

Ярлыки:

![Ярлыки](docs/screenshots/labels-en.png)

Контакты:

![Контакты](docs/screenshots/contacts-en.png)

Настройки почтового ящика, если установлен Mailu:

![Настройки почтового ящика](docs/screenshots/mailbox-en.png)

## Требования

- Roundcube 1.6.22 и тема Elastic. Поиск по контактам подменяет обработчики только для этой сборки. На другой версии Roundcube оставляет стандартный поиск.
- Плагин `managesieve`, если нужны блокировка отправителя и ярлыки через фильтры. Подключение ожидает ManageSieve по TLS.
- Для раздела "Почтовый ящик" и ссылки "Настройки Mailu" нужна панель Mailu по адресу `/admin/`. Без Mailu раздел и ссылка скрыты, остальная почта работает. Страницы Mailu используют язык, выбранный в Mailu. Ссылка "Настройки Mailu" находится в настройках, под ярлыками.
- Если письмо выбрано, кнопка-конверт помечает его непрочитанным или снова прочитанным. Кнопка ярлыков остаётся рядом.

Это бета.

## Установка

### Composer

Из каталога Roundcube:

```bash
composer require webdoka/webdoka-modern
```

Composer ставит плагин и копирует скин. Если установщик спросит, включите плагин. Если `config/config.inc.php` не обновился, добавьте плагин и задайте скин:

```php
$config['skin'] = 'webdoka_modern';
$config['plugins'][] = 'webdoka_modern';
```

### Архив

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

Включите `managesieve` перед `webdoka_modern`, если используете блокировку и ярлыки.

После входа откройте настройки оформления: там меняются цвет и логотип. Логотип Webdoka уже лежит в скине.

Чтобы сменить язык интерфейса, откройте настройки, раздел интерфейса пользователя, и выберите русский или английский.

## Установщик почтового сервера

Отдельный установщик ставит Mailu, Roundcube и этот скин на чистый Ubuntu. Он спрашивает только пароль администратора и сначала поднимает `example.com`. Перенос писем и смена MX в установщик не входят.

- Кейс: https://webdoka.ru/cases/servisy/webdoka-modern/
- Установщик: https://github.com/webdoker/webdoka-mail-installer
- Архив: https://webdoka.ru/downloads/webdoka-mail-installer-1.0.0-beta.zip

## Лицензия

Скин основан на Elastic Александра Махняка. Лицензия скина: [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Авторы указаны в `skin/beta-credits.html`.
