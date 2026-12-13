/* Smoke test for the built site: opens every study (and its 3D "In practice" model, where it has one)
   and reports any error thrown on the way.

   Open index.html in a browser, open the DevTools console, paste this file in and press Enter.
   It takes about half a second per view (under a minute in all), then prints the result and returns home. */
(async () => {
  const problems = [];
  let where = 'start';
  const onError = (e) => problems.push(`${where}: ${e.message || e}`);
  const consoleError = console.error;
  window.addEventListener('error', onError);
  console.error = (...args) => { problems.push(`${where}: ${args.map((x) => (x && x.message) || String(x)).join(' ')}`); consoleError.apply(console, args); };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let views = 0;
  try {
    for (const L of LESSONS) {
      const P = PRACTICE[L.id], modes = P && P.scene && SCENES[P.scene] ? ['', '/practice'] : [''];
      for (const m of modes) { where = L.id + m; location.hash = '#' + L.id + m; views++; await wait(500); }
    }
  } finally {
    location.hash = '#';
    window.removeEventListener('error', onError);
    console.error = consoleError;
  }
  console.log(problems.length
    ? `${problems.length} problem(s) in ${views} views:\n` + problems.join('\n')
    : `OK: ${LESSONS.length} studies, ${views} views, no errors`);
})();
