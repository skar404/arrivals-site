# arrivals.day

Website of [Arrivals: Travel Tracker](https://apps.apple.com/app/id6848464232). Plain static files, served by GitHub Pages from `main`.

`studio.css` and `img/gecko.png` are copies of the shared files of [malina.page](https://malina.page/). `malina.page/arrivals/*` redirects here.

## Languages

The site is in 64 languages: English at the root, the others under their code (`/de/`, `/zh-Hans/`). The list of languages and the look of the menu are the same on every site of malina.page.

The pages are built from `_l10n/`, do not edit `index.html`, `support.html`, `privacy.html`, the page of the calculator or the language folders by hand:

- GitHub Pages leaves out folders that begin with `_`, so `_l10n/` is not on the site. Do not add `.nojekyll`, it would publish them.
- `_l10n/*.html` are the pages with `{{keys}}`, `_l10n/words/<code>.json` the words, `_l10n/site.json` the settings.
- A regional variant such as `es-MX` names its language in `like` and holds only the words that differ.
- `INDEXED_LOCALES` in `site.json` lists the languages for search engines. The others stay on the site and in the menu, but are `noindex` and out of the sitemaps and hreflang; to bring one back, add its code and build. British, Australian and Canadian English point to the main English page, the privacy policy is in no sitemap.
- `python3 _l10n/build.py` writes the pages, `sitemap.xml` and `sitemap-<code>.xml`, `--check` tells whether they are up to date.

## Schengen calculator

`/schengen-90-180-calculator/` is in English only (`"only": "en"` in `site.json`): its page is `_l10n/calculator.html`, the script `schengen-90-180-calculator/calculator.js`. It counts in calendar days, sends nothing and stores nothing. The dates agree with the [official calculator of the European Commission](https://home-affairs.ec.europa.eu/policies/schengen/schengen-visas/short-stay-calculator_en) in the cases of the tests, checked on 30 December 2026; check again after a change of the rule.

```sh
node --test _l10n/test_calculator.mjs
```

## Texts

The support and privacy texts are in English only; in the other languages just the header and the footer are translated. `app_in_english` in `site.json` adds "app in English" under the App Store badge: turn it off once the store has a translated version. The translations are machine-made and have not been read by native speakers.
