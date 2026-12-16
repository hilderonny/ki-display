# Display setup (any browser device)

> Executed by the user; Claude hands steps over in German. Pi kiosk specifics: `setup-pi.md` (roadmap step 4).
> Placeholders: `<DOMAIN>`, `<NAME>` (display name, a–z 0–9 -), `<DISPLAY_TOKEN>`.

## 1. Create the display on the VPS
```sh
sudo ki-display-admin display add <NAME> --label "<Label>" --width <px> --height <px> --distance <m> --input none|touch|remote
```
- Prints the complete client URL once: `https://<DOMAIN>/display/?slot=<NAME>#token=<DISPLAY_TOKEN>` (slot = display name, so several displays can share one browser). `display token <NAME>` rotates the token and prints a new URL. Width/height: the screen's CSS viewport (e.g. 1920x1080 TV, 1180x820 iPad landscape); distance: typical viewing distance in meters.
- Check: `sudo ki-display-admin display list` shows the display.

## 2. Open the client on the device
- Open the URL printed in step 1 (copy & paste). Several displays in one browser (e.g. one window per monitor) work out of the box, one window per display URL.
- Expected: clock, label, "Verbunden – bereit"; the token disappears from the address bar.
- Tablets: "Zum Home-Bildschirm" (iOS Safari: Share → Zum Home-Bildschirm; Android Chrome: ⋮ → App installieren) for fullscreen without browser UI; otherwise tap "Vollbild".
- Reset stored token: open `…/display/#reset` (with `?slot=` if used).

## 3. Check
- Claude: `list_displays` shows the display `online` with device viewport; `show_html` test content appears and is confirmed.
- Disconnect test: switch device Wi-Fi off/on → badge "Keine Verbindung", then reconnect and last content restored.

## Notes
- The same token used in two windows: the newer one wins, the older shows "Von einem anderen Fenster übernommen".
- Screen power (`power`) only works on the Pi kiosk (step 4); other devices report "nicht verfügbar".
