# Freefall

A simulation lab for physics and machine learning. Change any setting while an experiment runs.

Freefall is a Claude artifact that you install as a Mac app. It is plain JavaScript and CSS, with no build step.

## What it does

- Physics: orbits, a chaotic pendulum, throwing, waves and a gas.
- Machine learning: a small neural network, a race between optimisers, and diffusion.
- Checks its numbers against theory while it runs.

## Install

You need a Mac with the Claude desktop app. Nothing else is needed.

1. Download this repo with **Code > Download ZIP**.
2. In the Claude desktop app, attach the zip and ask:

   > Create an artifact from the files in this zip, exactly as they are, titled Freefall. Declare the capabilities desktop and sample.

3. Open the artifact and click **Install App**.

## Before you install

- Freefall asks for no special access.

## Look at it in a browser

In this folder, run:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. The experiments run in the browser.

## Credits

- Fonts: Oswald, Onest and IBM Plex Mono, under the SIL Open Font License. See `ds/fonts/LICENSES.txt`.
- Look: the [Cutaway design system](https://github.com/Yoshitd/cutaway-design-system).

## Licence

MIT. See `LICENSE`. The fonts keep their own licence. See `ds/fonts/LICENSES.txt`.
