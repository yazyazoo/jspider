English | [Italiano](filecrypt.it.md)

# Filecrypt: manual verification and local link extraction

This experiment uses the browser session. The local bridge is not a runtime dependency.

1. In the sidebar or Global Search, press **Sblocca Filecrypt** in the offer card.
2. JSpider opens its own Filecrypt tab. Complete the site's Cloudflare/CutCaptcha
   verification there.
3. JSpider reads the unlocked page and decrypts its archive URLs locally.
   It never presses Download, Click'n'Load or DLC, intercepts the official
   extension, or sends requests to JDownloader.
4. Once Filestore/Terabytez links are available, it closes only its own support
   tab. If that tab was active, it returns to the sidebar or Global Search page that launched it.
5. Confirmation and counts remain inside the unlocked version card. Unlocking
   never starts JD or TaskFlow operations. Continue with Quick Workflow once
   all selected versions contain links for the chosen hosts.

Automatic recommendations never open containers. Deselecting a version stops
the wait and closes its verification tab. Operator-opened tabs are never reused
or closed.

## Structure and boundaries

- The widget remains on the original Filecrypt page. No sidebar checkbox copy
  and no OCR.
- The sidebar checks only its own support tab state; it does not repeatedly
  request server pages to attempt to get past the CAPTCHA.
- Static data already published on the unlocked page are parsed without
  executing its JavaScript handlers. Local decryption uses WebCrypto.
- No JD SDK, login, JD session, direct JD requests or DLC service.
  Normal Click'n'Load remains with the official extension.
- Origins, limits and timing live in `src/collectors/filecrypt/config.json`.
- `src/collectors/filecrypt/` handles reading/data, the background owns support
  tabs, and the sidebar presents per-version progress and results.
- Unknown formats, closed tabs and timeouts produce explicit errors rather
  than usable-looking links.
- Filecrypt is not allowed for **Follow season** because verification cookies can expire before later runs.
- The complete flow was verified in Brave on Piano: after manual verification,
  JSpider displayed 8 Filestore URLs (7 RAR and 1 REV) inside the unlocked
  version card, without submitting anything to JD or TaskFlow.
