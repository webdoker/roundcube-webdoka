# Webdoka Modern

Beta skin and plugin for Roundcube 1.6.22.

Install the `webdoka_modern` skin and the `webdoka_modern` plugin together. The plugin enables the Modern interface, colored labels, address search, contact cards, and sender blocking.

The interface follows the language selected in Roundcube. Russian and English are included. Other Roundcube languages keep the standard Roundcube screens and show the Modern labels in English.

## Screenshots

Inbox and message preview:

![Inbox and message preview](docs/screenshots/inbox-en.png)

Compose window:

![Compose window](docs/screenshots/compose-en.png)

Advanced search:

![Advanced search](docs/screenshots/search-en.png)

Labels:

![Labels](docs/screenshots/labels-en.png)

Contacts:

![Contacts](docs/screenshots/contacts-en.png)

Mailbox settings, when Mailu is installed:

![Mailbox settings](docs/screenshots/mailbox-en.png)

## Requirements

- Roundcube 1.6.22 and the Elastic theme. Contact search replaces handlers only for this build. On another version, Roundcube keeps the stock search.
- The `managesieve` plugin, if you need sender blocking and labels through filters. The connection expects ManageSieve over TLS.
- For the Mailbox section and the Mailu settings link, a Mailu admin panel at `/admin/`. Without Mailu, that section and the link stay hidden and the rest of the mail UI still works. Mailu pages use the language selected in Mailu. The Mailu settings link is in Settings, under Labels.
- With a message selected, the envelope button marks it unread or read again. The labels button stays next to it.

This is a beta.

## Installation

### Composer

From the Roundcube directory:

```bash
composer require webdoka/webdoka-modern
```

Composer installs the plugin and copies the skin. If the installer asks, enable the plugin. If `config/config.inc.php` was not updated, add the plugin and set the skin:

```php
$config['skin'] = 'webdoka_modern';
$config['plugins'][] = 'webdoka_modern';
```

### Archive

Copy the directories from the archive:

```text
skins/webdoka_modern    ->  <roundcube>/skins/webdoka_modern
plugins/webdoka_modern  ->  <roundcube>/plugins/webdoka_modern
```

In `config/config.inc.php`:

```php
$config['skin'] = 'webdoka_modern';
$config['plugins'][] = 'webdoka_modern';
```

Enable `managesieve` before `webdoka_modern` if you use blocking and labels.

After login, open Settings and the appearance section to change the color and logo. The Webdoka logo is already in the skin.

To switch the interface language, open Settings, User Interface, and choose Russian or English.

## Mail server installer

A separate installer puts Mailu, Roundcube, and this skin on a clean Ubuntu server. It asks only for the admin password and starts with `example.com`. Mail migration and MX cutover are not included.

- Case page: https://webdoka.ru/cases/servisy/webdoka-modern/
- Installer: https://github.com/webdoker/webdoka-mail-installer
- Archive: https://webdoka.ru/downloads/webdoka-mail-installer-1.0.0-beta.zip

## Установщик почтового сервера

Отдельный установщик ставит Mailu, Roundcube и этот скин на чистый Ubuntu. Он спрашивает только пароль администратора и сначала поднимает `example.com`. Перенос писем и смена MX в установщик не входят.

- Кейс: https://webdoka.ru/cases/servisy/webdoka-modern/
- Установщик: https://github.com/webdoker/webdoka-mail-installer
- Архив: https://webdoka.ru/downloads/webdoka-mail-installer-1.0.0-beta.zip

## License

The skin is based on Elastic by Aleksander Machniak. Skin license: [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Authors are listed in `skin/beta-credits.html`.
