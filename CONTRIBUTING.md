# Contributing

Thanks for helping. Pull requests that fix a [known issue](docs/KNOWN-ISSUES.md), sharpen a study or add a new one
are all welcome.

1. Edit the files in `src/`, not `index.html`. If someone did edit `index.html` directly, run
   `python3 scripts/unpack.py index.html` to move the change back into `src/`.
2. Run `python3 scripts/build.py` and open `index.html` to try your change, on a phone-sized window too.
3. Before you push:
   - run `python3 scripts/build.py --check` and `node --test tests/math.test.js`
   - paste `tests/console-smoke.js` into the browser console and check it reports no errors
   - commit the rebuilt `index.html` together with your source changes
4. New studies follow [docs/ADDING-A-STUDY.md](docs/ADDING-A-STUDY.md), including its quality bar. Moving parts stay
   joined, arrows land on what they act on, nothing overlaps by accident, and text never sits on the model.

Keep physics honest: state the model and its assumptions in the study's "Go deeper" note, call made-up values
"representative", and put units on every number.
