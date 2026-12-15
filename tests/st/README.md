# Browser checks against a real SillyTavern

These scripts drive a real SillyTavern in Chromium (Playwright, Pixel 7 emulation). They are not a test
suite with pass/fail counts: each prints what it measured, and you read the output.

## Setup (cloud session)

```bash
cd /tmp/st-work   # any scratch folder outside the repo
git clone --depth 1 -b staging https://github.com/SillyTavern/SillyTavern.git realst
cd realst && npm ci
# run in the background, with a long timeout: node server.js --port 8000 --listen false
mkdir -p data/default-user/extensions
cp -r /home/user/ThemeCssPlus data/default-user/extensions/ThemeCssPlus   # copy again after every change
```

`ctsi.js` also needs the Custom Theme Style Inputs extension:
`git clone --depth 1 https://github.com/IceFog72/SillyTavern-CustomThemeStyleInputs data/default-user/extensions/ctsi`.
In the staging build its settings drawer does not appear (its anchor `[name="FontBlurChatWidthBlock"]` is missing),
so only the merged CSS variable can be checked, not its UI.

Run a script from a scratch folder (screenshots are written to the current folder): `node /home/user/ThemeCssPlus/tests/st/back.js`.

## Scripts

- `back.js`: editor cancel / back button stack (phone back), settings screen.
- `heavy.js`: performance with 8×700-line snippets, CPU throttled 6× (open manager, typing).
- `kb.js`: panel follows the on-screen keyboard (viewport resize) in the same frame.
- `search2.js`: editor find (Korean and English), next match.
- `ml.js`: multi-line text pasted into the find box.
- `tcpfind.js`: punctuation-tolerant find, replace keeping line breaks, multi-line replace box, replace all, list search.
- `ctsi.js`: `--custom-theme-style-inputs` merge (theme + snippet, theme edit, snippet off, broken JSON).

The page error `Unexpected token 'I', "Internal S"...` comes from SillyTavern itself in this setup (no AI backend) and can be ignored.
