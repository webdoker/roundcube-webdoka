# Webdoka Modern

Beta skin and plugin for Roundcube 1.6.22.

Install the `webdoka_modern` skin and the `webdoka_modern` plugin together. The plugin enables the Modern interface, colored labels, address search, contact cards, and sender blocking.

## Requirements

- Roundcube 1.6.22 and the Elastic theme. Contact search replaces handlers only for this build. On another version, Roundcube keeps the stock search.
- The `managesieve` plugin, if you need sender blocking and labels through filters. The connection expects ManageSieve over TLS.
- For the Mailbox section, a Mailu admin panel at `/admin/`. Without Mailu, that section stays hidden and the rest of the mail UI still works.

This is a beta. Standard Roundcube screens follow the language selected in the account. Custom Modern labels are mostly in Russian. A few blocklist and filter-set messages also have English text.

## Installation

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

## License

The skin is based on Elastic by Aleksander Machniak. Skin license: [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Authors are listed in `skins/webdoka_modern/beta-credits.html`.
