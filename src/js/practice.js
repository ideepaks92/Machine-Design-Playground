/* =====================================================================
   "In practice": the product or method that applies each lesson, with
   steps, photos/animations (Wikimedia Commons, credited) and offline
   animated diagrams.  Also the 3D pin-and-slot locating model.
   ===================================================================== */
const SVGX = (function () {
  const open = '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11">';
  const kt = (vals, keys, dur, attr) => `<animate attributeName="${attr}" values="${vals}" keyTimes="${keys}" dur="${dur}" repeatCount="indefinite"/>`;
  return {
    over: open + `<text x="80" y="20" text-anchor="middle" font-weight="700" fill="#dc2626">4 legs: rocks</text><text x="240" y="20" text-anchor="middle" font-weight="700" fill="#059669">3 legs: always sits</text>
<path d="M10 124 H118 L126 118 H152" fill="none" stroke="#94a3b8" stroke-width="3"/>
<g><animateTransform attributeName="transform" type="rotate" values="0 130 118;-3.4 130 118;0 130 118" dur="1.4s" repeatCount="indefinite"/><rect x="20" y="64" width="120" height="10" rx="2" fill="#5b8def"/><rect x="27" y="74" width="6" height="44" fill="#334155"/><rect x="127" y="74" width="6" height="44" fill="#334155"/></g>
<circle cx="30" cy="121" r="5" fill="none" stroke="#dc2626" stroke-width="1.5"><animate attributeName="opacity" values="1;0;1" dur="1.4s" repeatCount="indefinite"/></circle>
<text x="80" y="142" text-anchor="middle" fill="#64748b">the 4th leg is redundant</text>
<path d="M170 124 H262 L270 117 H312" fill="none" stroke="#94a3b8" stroke-width="3"/><rect x="241" y="74" width="5" height="50" fill="#94a3b8"/>
<rect x="184" y="64" width="120" height="10" rx="2" fill="#5b8def"/><rect x="191" y="74" width="6" height="50" fill="#334155"/><rect x="291" y="74" width="6" height="43" fill="#334155"/>
<text x="240" y="142" text-anchor="middle" fill="#64748b">3 points always define a plane</text></svg>`,
    kin: open + `<text x="95" y="16" text-anchor="middle" font-weight="700" fill="#0f172a">3 balls, 3 vees (top view)</text>
<g transform="translate(95 80)"><circle r="56" fill="#e2e8f0" stroke="#94a3b8"/>
<g stroke="#64748b" stroke-width="2"><line x1="5" y1="-24" x2="5" y2="-50"/><line x1="-5" y1="-24" x2="-5" y2="-50"/><line x1="18.3" y1="16.3" x2="40.8" y2="29.3"/><line x1="23.3" y1="7.7" x2="45.8" y2="20.7"/><line x1="-23.3" y1="7.7" x2="-45.8" y2="20.7"/><line x1="-18.3" y1="16.3" x2="-40.8" y2="29.3"/></g>
<g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;10 -8;-8 -9;0 0;0 0" keyTimes="0;0.25;0.45;0.65;0.85;1" dur="3.2s" repeatCount="indefinite"/><circle r="52" fill="#5b8def" fill-opacity="0.32" stroke="#2563eb" stroke-width="1.5"/><circle cx="0" cy="-37" r="7" fill="#0f172a"/><circle cx="32" cy="18.5" r="7" fill="#0f172a"/><circle cx="-32" cy="18.5" r="7" fill="#0f172a"/></g></g>
<g transform="translate(245 78)"><text y="-58" text-anchor="middle" font-weight="700" fill="#0f172a">one ball, side view</text><path d="M-44 -14 L0 30 L44 -14" fill="none" stroke="#64748b" stroke-width="3"/>
<circle cx="0" cy="4.5" r="18" fill="#0f172a">${kt('4.5;4.5;-26;-26;4.5;4.5', '0;0.25;0.45;0.65;0.85;1', '3.2s', 'cy')}</circle>
<g fill="#ef4444">${kt('1;1;0;0;1;1', '0;0.25;0.45;0.65;0.85;1', '3.2s', 'opacity')}<circle cx="-12.7" cy="17.2" r="3.5"/><circle cx="12.7" cy="17.2" r="3.5"/></g>
<text y="50" text-anchor="middle" fill="#64748b">2 contacts per ball → 6</text></g>
<text x="95" y="146" text-anchor="middle" fill="#059669" font-weight="600">lift off, put back: same place</text></svg>`,
    thermal: (function () { const K = '0;0.2;0.5;0.8;1', d = '3.4s'; return open + `<text x="160" y="18" text-anchor="middle" font-weight="700" fill="#0f172a">The shaft warms up and grows</text>
<rect x="36" y="48" width="48" height="54" rx="3" fill="#cbd5e1"/><rect x="52" y="58" width="16" height="34" fill="#94a3b8" stroke="#334155"/><rect x="48" y="56" width="3" height="38" fill="#334155"/><rect x="69" y="56" width="3" height="38" fill="#334155"/>
<rect x="226" y="48" width="66" height="54" rx="3" fill="#cbd5e1"/><rect x="234" y="58" width="50" height="34" fill="#f8fafc"/>
<rect x="30" y="69" width="232" height="12" rx="2" fill="#93b4f5">${kt('232;232;246;246;232', K, d, 'width')}${kt('#93b4f5;#93b4f5;#f87171;#f87171;#93b4f5', K, d, 'fill')}</rect>
<rect x="240" y="58" width="16" height="34" fill="#94a3b8" stroke="#334155">${kt('240;240;254;254;240', K, d, 'x')}</rect>
<text x="60" y="118" text-anchor="middle" fill="#334155" font-weight="600">locating</text><text x="60" y="131" text-anchor="middle" fill="#64748b">clamped both ways</text>
<text x="259" y="118" text-anchor="middle" fill="#334155" font-weight="600">floating</text><text x="259" y="131" text-anchor="middle" fill="#64748b">slides in its bore</text>
<text x="160" y="40" text-anchor="middle" fill="#2563eb">20 °C${kt('1;1;0;0;1', K, d, 'opacity')}</text><text x="160" y="40" text-anchor="middle" fill="#dc2626" opacity="0">+40 °C: no force builds up${kt('0;0;1;1;0', K, d, 'opacity')}</text></svg>`; })(),
    holes: open + `<rect x="10" y="36" width="14" height="80" fill="#94a3b8"/><rect x="24" y="50" width="262" height="8" fill="#f87171"/><rect x="24" y="58" width="262" height="34" fill="#e2e8f0"/><rect x="24" y="92" width="262" height="8" fill="#60a5fa"/>
<line x1="24" y1="75" x2="286" y2="75" stroke="#94a3b8" stroke-dasharray="4 3"/>
<g fill="#fff" stroke="#94a3b8">${kt('0;0;1;1;0', '0;0.15;0.4;0.85;1', '4s', 'opacity')}<circle cx="62" cy="75" r="11"/><circle cx="108" cy="75" r="11"/><circle cx="154" cy="75" r="11"/><circle cx="200" cy="75" r="11"/><circle cx="246" cy="75" r="11"/></g>
<path d="M280 14 V42" stroke="#e11d48" stroke-width="3"/><path d="M274 38 L280 48 L286 38 Z" fill="#e11d48"/>
<text x="140" y="44" text-anchor="middle" fill="#b91c1c">top flange: high stress (tension)</text><text x="150" y="114" text-anchor="middle" fill="#1d4ed8">bottom flange: high stress (compression)</text>
<text x="160" y="136" text-anchor="middle" fill="#334155" font-weight="600">holes on the neutral axis: much lighter, nearly as stiff</text></svg>`,
    stvenant: (function () { const K = '0;0.2;0.45;0.85;1', d = '3.2s'; return open + `<text x="80" y="16" text-anchor="middle" font-weight="700" fill="#dc2626">bolt too close</text><text x="240" y="16" text-anchor="middle" font-weight="700" fill="#059669">bolt about 3 t away</text>
<rect x="15" y="26" width="130" height="100" rx="6" fill="#e2e8f0" stroke="#94a3b8"/><rect x="175" y="26" width="130" height="100" rx="6" fill="#e2e8f0" stroke="#94a3b8"/>
<ellipse cx="70" cy="76" rx="22" ry="22" fill="#fff" stroke="#334155" stroke-width="2">${kt('22;22;18.5;18.5;22', K, d, 'rx')}${kt('22;22;25;25;22', K, d, 'ry')}</ellipse>
<circle cx="215" cy="76" r="22" fill="#fff" stroke="#334155" stroke-width="2"/>
<circle cx="112" cy="76" r="0" fill="#f87171" fill-opacity="0.4">${kt('0;0;30;30;0', K, d, 'r')}</circle><circle cx="288" cy="76" r="0" fill="#f87171" fill-opacity="0.4">${kt('0;0;30;30;0', K, d, 'r')}</circle>
<circle cx="112" cy="76" r="8" fill="#334155"/><circle cx="288" cy="76" r="8" fill="#334155"/>
<text x="80" y="142" text-anchor="middle" fill="#64748b">the bearing bore goes oval</text><text x="240" y="142" text-anchor="middle" fill="#64748b">strain fades before the bore</text></svg>`; })(),
    stab: open + `<text x="160" y="16" text-anchor="middle" font-weight="700" fill="#0f172a">The same ball screw, pushed along its axis</text>
<rect x="18" y="38" width="22" height="26" rx="3" fill="#475569"/>
<path d="M40 51 C120 51 220 51 290 51" fill="none" stroke="#a3adb8" stroke-width="7" stroke-linecap="round"><animate attributeName="d" values="M40 51 C120 51 220 51 290 51;M40 51 C120 51 220 46 290 28;M40 51 C120 51 220 51 290 51" dur="2s" repeatCount="indefinite"/></path>
<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -23;0 0" dur="2s" repeatCount="indefinite"/><path d="M316 51 H302" stroke="#e11d48" stroke-width="2.5"/><path d="M304 46 L296 51 L304 56 Z" fill="#e11d48"/></g>
<text x="150" y="80" text-anchor="middle" fill="#dc2626">fixed–free: buckles at Pcr</text>
<rect x="18" y="99" width="22" height="26" rx="3" fill="#475569"/><rect x="290" y="99" width="22" height="26" rx="3" fill="#475569"/><path d="M40 112 H290" stroke="#a3adb8" stroke-width="7"/>
<text x="165" y="141" text-anchor="middle" fill="#059669">fixed–fixed: about 16× the buckling load</text></svg>`,
    sym: (function () { const d = '3s'; const an = (a, b) => `<animate attributeName="d" values="${a};${b};${a}" dur="${d}" repeatCount="indefinite"/>`; return open + `<text x="80" y="18" text-anchor="middle" font-weight="700" fill="#dc2626">steel on aluminium</text><text x="240" y="18" text-anchor="middle" font-weight="700" fill="#059669">steel · alu · steel</text>
<rect x="8" y="62" width="14" height="40" fill="#475569"/>
<path d="M22 78 Q80 78 140 78" fill="none" stroke="#64748b" stroke-width="7">${an('M22 78 Q80 78 140 78', 'M22 78 Q85 74 140 50')}</path>
<path d="M22 85 Q80 85 140 85" fill="none" stroke="#cbd5e1" stroke-width="7">${an('M22 85 Q80 85 140 85', 'M22 85 Q86 81 142 56')}</path>
<rect x="168" y="62" width="14" height="40" fill="#475569"/>
<path d="M182 72 H300" stroke="#64748b" stroke-width="6">${an('M182 72 H300', 'M182 72 H305')}</path><path d="M182 81 H300" stroke="#cbd5e1" stroke-width="8">${an('M182 81 H300', 'M182 81 H306')}</path><path d="M182 90 H300" stroke="#64748b" stroke-width="6">${an('M182 90 H300', 'M182 90 H305')}</path>
<text x="160" y="124" text-anchor="middle" fill="#64748b">warm it up: one bends, the other just grows</text>
<text x="160" y="142" text-anchor="middle" fill="#2563eb">20 °C<animate attributeName="opacity" values="1;0;1" dur="${d}" repeatCount="indefinite"/></text><text x="160" y="142" text-anchor="middle" fill="#dc2626" opacity="0">+30 °C<animate attributeName="opacity" values="0;1;0" dur="${d}" repeatCount="indefinite"/></text></svg>`; })(),
    flex: (function () { const d = '2.6s'; const bl = (x) => `<path d="M${x} 118 C${x} 80 ${x} 80 ${x} 44" fill="none" stroke="#334155" stroke-width="3"><animate attributeName="d" values="M${x} 118 C${x} 80 ${x} 80 ${x} 44;M${x} 118 C${x} 80 ${x + 20} 80 ${x + 20} 44;M${x} 118 C${x} 80 ${x} 80 ${x} 44;M${x} 118 C${x} 80 ${x - 20} 80 ${x - 20} 44;M${x} 118 C${x} 80 ${x} 80 ${x} 44" dur="${d}" repeatCount="indefinite"/></path>`; return open + `<text x="160" y="16" text-anchor="middle" font-weight="700" fill="#0f172a">Parallel-blade flexure</text>
<rect x="50" y="118" width="220" height="16" rx="3" fill="#475569"/>${bl(80)}${bl(240)}
<rect x="60" y="28" width="200" height="16" rx="3" fill="#5b8def"><animateTransform attributeName="transform" type="translate" values="0 0;20 0;0 0;-20 0;0 0" dur="${d}" repeatCount="indefinite"/></rect>
<text x="160" y="84" text-anchor="middle" fill="#64748b">moves by bending:</text><text x="160" y="98" text-anchor="middle" fill="#334155" font-weight="600">no friction, no backlash,</text><text x="160" y="111" text-anchor="middle" fill="#334155" font-weight="600">no wear</text></svg>`; })(),
    hold: (function () { const d = '4.4s', KA = '0;0.3;0.42;0.88;1', KT = '0;0.29;0.3;0.88;0.9;1';
      const arm = (cx, swing) => `<rect x="${cx - 24}" y="40" width="20" height="34" rx="3" fill="#475569"/>
<g>${swing ? `<animateTransform attributeName="transform" type="rotate" values="0 ${cx} 57;0 ${cx} 57;60 ${cx} 57;60 ${cx} 57;0 ${cx} 57" keyTimes="${KA}" dur="${d}" repeatCount="indefinite"/>` : ''}<rect x="${cx}" y="54" width="62" height="6" rx="2" fill="#5b8def"/>
<g>${swing ? `<animateTransform attributeName="transform" type="rotate" values="0 ${cx + 60} 57;0 ${cx + 60} 57;-60 ${cx + 60} 57;-60 ${cx + 60} 57;0 ${cx + 60} 57" keyTimes="${KA}" dur="${d}" repeatCount="indefinite"/>` : ''}<line x1="${cx + 60}" y1="57" x2="${cx + 60}" y2="70" stroke="#713f12" stroke-width="2"/><rect x="${cx + 48}" y="70" width="24" height="20" rx="3" fill="#a16207"/></g></g><circle cx="${cx}" cy="57" r="5" fill="#0f172a"/>`;
      return open + `<text x="80" y="18" text-anchor="middle" font-weight="700" fill="#dc2626">spur gears back-drive</text><text x="240" y="18" text-anchor="middle" font-weight="700" fill="#059669">self-locking worm</text>
${arm(64, true)}${arm(224, false)}
<text x="240" y="112" text-anchor="middle" fill="#059669" font-weight="600" opacity="0">✓ holds${kt('0;0;1;1;0;0', KT, d, 'opacity')}</text>
<text x="160" y="140" text-anchor="middle" fill="#059669" font-weight="700">POWER ON${kt('1;1;0;0;1;1', KT, d, 'opacity')}</text><text x="160" y="140" text-anchor="middle" fill="#dc2626" font-weight="700" opacity="0">POWER OFF${kt('0;0;1;1;0;0', KT, d, 'opacity')}</text></svg>`; })()
  };
})();

/* Photos: Wikimedia Commons file names. Author and licence are shown where they were confirmed. */
const CC = { bysa40: 'https://creativecommons.org/licenses/by-sa/4.0/', bysa25: 'https://creativecommons.org/licenses/by-sa/2.5/', by25: 'https://creativecommons.org/licenses/by/2.5/', gfdl: 'https://www.gnu.org/licenses/fdl-1.3.html' };
const PRACTICE = {
  dof: { title: 'Locating pins, rest pads and a clamp (3-2-1 fixturing)', scene: 'locate', cfg: { variant: 'diamond' },
    how: 'Production fixtures turn the six-constraint rule into hardware: <b>three rest pads</b> under the main face, a <b>round pin</b> in one hole, and a <b>diamond pin or a slot</b> at a second hole. The <b>clamp</b> only pushes the part onto those locators; it never locates.',
    steps: ['Pick the biggest, flattest face as the primary datum and put three rest pads under it, spread as wide as you can.', 'Put a round pin in the most accurate hole. It fixes X and Z.', 'Put a diamond (relieved) pin, or a slot in the part, at a second hole far from the first. It only stops rotation.', 'Clamp straight down over the rest pads, so the clamp force can\'t pull the part off its locators.'],
    photos: [{ f: 'Toggle-clamp manual horizontal 3D animated.gif', cap: 'A toggle clamp: it holds the part against the locators but does not decide where the part sits.', by: 'Silberwolf', lic: 'CC BY-SA 2.5', licUrl: CC.bysa25 }],
    idea: 'A part with two holes sits on <b>3 rest pads + a round pin + a diamond pin</b>: 3 + 2 + 1 = 6 constraints. Change the hole-spacing error in the part and watch which pin sets still let it drop on.',
    tries: ['With <b>Round + diamond pin</b>, drag the hole-spacing error all the way. The part still drops on, and it still can\'t rotate.', 'Switch to <b>Two round pins</b>. Past ±20 µm the part sits on the pin tops: it won\'t go on.', 'Try <b>Slot turned 90°</b>. It jams like two round pins <i>and</i> swings about pin 1.'],
    deeper: 'Round pin in a hole: 2 constraints (X, Z). Diamond pin: its narrow lands touch only across the line between the pins, so it adds 1 constraint (rotation about pin 1) and has clearance along that line. A slot in the part pointing at the round pin does the same job. Three rest pads give lift and two tilts. The model uses 8 mm pins at 120 mm spacing with 10 µm of radial clearance, 70 µm of diamond relief and a ±75 µm slot. Forcing two round pins past their clearance takes roughly 60 N per µm of interference.' },
  blanding: { title: 'Struts with rod ends: one strut is one constraint line',
    how: 'A slender strut with a ball joint (rod end) at each end can only push or pull along the line between its joints, so it is a constraint line you can buy. Six of them make a <b>hexapod</b> (Stewart platform): the platform is exactly constrained, and changing strut lengths moves it in all six directions.',
    steps: ['Draw the freedoms you want to keep: rotation axes and slide directions.', 'Place each strut so its line crosses (or is parallel to) every freedom you want to keep.', 'Use rod ends or flexure "wires" at both ends, so each strut carries only axial force.', 'Count: struts = 6 − freedoms. Check that no unwanted rotation axis crosses all of them.'],
    photos: [{ f: 'Hexapod general Anim.gif', cap: 'A hexapod: six struts, six constraint lines, and the platform is held exactly.', by: 'UtzOnBike', lic: 'GFDL', licUrl: CC.gfdl }, { f: 'Hexapod positioner aka Stewart platform x2.jpg', cap: 'A real hexapod positioner, with a joint at each end of every strut.' }] },
  over: { title: 'Round pin + diamond pin, never two round pins', scene: 'locate', cfg: { variant: 'two' },
    how: 'Two round pins in two holes over-constrain the distance between them: if the hole spacing is off by more than the clearance, the part won\'t go on, or it goes on strained. Relieve the second pin (a <b>diamond pin</b>) or make the second hole a <b>slot pointing at the first pin</b>. The same thinking gives stools three legs and machines three feet plus adjustable ones.',
    steps: ['Count constraints per feature: round pin = 2, diamond pin or slot = 1, flat rest pad = 1.', 'If the total is more than 6 minus the freedoms you want, something is redundant. Find which line it duplicates.', 'Relieve that feature (diamond pin, slot, clearance hole, slotted bolt hole) or make it compliant.', 'Point slots at the primary pin, and turn a diamond pin\'s narrow lands across the line between the pins.'],
    svg: SVGX.over, svgCap: 'Four legs on an uneven floor rock; three always sit.',
    idea: 'Start with the classic mistake: <b>two round pins</b>. The part only goes on if its hole spacing is within the pin clearance. Then fix it.',
    tries: ['Drag the hole-spacing error past ±20 µm. The part won\'t go on.', 'Switch to <b>Round + diamond pin</b> or <b>Round pin + slot</b>. Same part, and now it drops on.', 'Try <b>Slot turned 90°</b>: the wrong slot direction jams and leaves rotation free.'] },
  kinematic: { title: 'Kinematic mounts and quick-change pallets',
    how: 'Kinematic couplings are sold as optical mirror mounts, CMM probe-change racks and machine-tool pallet systems. Three hardened balls sit in three V-grooves (Maxwell), or in a cone, a vee and a flat (Kelvin). A spring or magnet provides the preload.',
    steps: ['Aim the grooves at the centre of the ball triangle, so the groove lines bisect its angles.', 'Use hardened balls and grooves (or pairs of carbide rods as the vee flanks) so contact stresses stay elastic.', 'Preload through the middle of the ball triangle with a spring or magnet, not a rigid bolt.', 'Keep it clean: one grain of dust under a ball becomes the repeatability error.'],
    svg: SVGX.kin, svgCap: 'Lift the plate off and put it back: each ball finds its two flanks again.' },
  thermal: { title: 'Locating + non-locating bearing arrangement',
    how: 'Gearboxes and motors use one <b>locating</b> bearing clamped axially on both rings, and one <b>non-locating</b> bearing free to slide: a cylindrical roller bearing whose rings can separate (NU or N type), or a ball bearing with a sliding fit in its housing.',
    steps: ['Choose which end locates: usually the end next to the gears or tool, where axial position matters most.', 'Clamp both rings of the locating bearing in both directions (shoulder, circlip or locknut).', 'At the other end fit an NU/N roller bearing, or give the ball bearing\'s outer ring a sliding fit with room to move.', 'Check the room for growth: Δα·ΔT·L plus the assembly tolerances.'],
    svg: SVGX.thermal, svgCap: 'The shaft grows; the floating bearing slides instead of fighting.',
    photos: [{ f: 'Porsche-gearbox-cutaway.jpg', cap: 'A gearbox cutaway: every shaft runs on one locating and one floating bearing.', lic: 'GFDL', licUrl: CC.gfdl }, { f: 'Cylindrical-roller-bearing din5412-t1 type-nup ex.png', cap: 'Cylindrical roller bearing (NUP type shown). The NU and N versions leave one ring without ribs so the shaft can slide: the classic floating bearing.' }] },
  coupling: { title: 'Flexible couplings plus a separate thrust bearing',
    how: 'Real drives split the job. A <b>support unit</b> or bearing housing (often an angular-contact pair plus a floating bearing) carries the driven body\'s weight and side loads, and a <b>flexible coupling</b> carries only torque across to the motor.',
    steps: ['List the loads on the driven body: weight and thrust (axial), belt or process loads (radial). None of them should pass through the motor.', 'Support the driven shaft on its own bearings: one locating (axial both ways), one floating.', 'Choose the coupling: Oldham for parallel offset, jaw for cheap and damped, bellows or disc for stiff, backlash-free servo drives.', 'Align within the coupling\'s rating (offset % + angle % + axial % ≤ 100) and check the motor catalogue\'s allowable shaft loads.'],
    photos: [{ f: 'Oldham 120x30.gif', cap: 'Oldham coupling: the centre cross slides in both slots, so offset shafts still turn together.' },
      { f: 'Universal joint.gif', cap: 'A universal (Cardan) joint passes torque through an angle.', by: 'Van helsing', lic: 'GFDL or CC BY 2.5', licUrl: CC.by25 },
      { f: 'Cardan-joint DIN808 type-D z-arrangement topview animated.gif', cap: 'Two Cardan joints in a Z arrangement take up a parallel offset, and their speed ripples cancel.', by: 'Silberwolf' }] },
  elastic: { title: 'Hirth and curvic couplings, LEGO studs',
    how: 'Instead of six perfect contacts, use dozens of compliant ones and squeeze them together. A <b>Hirth coupling</b> meshes many radial teeth: under bolt preload the teeth deform slightly and average out their pitch errors, which gives centring and indexing to a few microns.',
    steps: ['Use many contacts that are each a little compliant (teeth, studs, ribs).', 'Apply a large, controlled preload so every contact touches.', 'Lap or run them in together, so the errors shrink further.', 'Keep them clean, and expect to need more clamping force than a kinematic coupling.'],
    photos: [{ f: 'Hirth joint.jpg', cap: 'Hirth joint: many radial teeth mesh and average out each other\'s errors.' }] },
  build: { title: 'Real slides: vee-and-flat ways and crossed-roller slides',
    how: 'Machine-tool beds use a vee on one side and a flat on the other: five contacts, none redundant, with gravity as preload. Precision crossed-roller slides use two preloaded vees, which is stiff but over-constrained, so their rails are ground and matched in sets.',
    steps: ['Sketch the five constraint lines first. Check that only the slide direction is left free.', 'Pick hardware for each line: a vee pad gives 2, a flat pad gives 1.', 'Add preload (gravity, springs, or a gib on a dovetail) so every contact stays closed.', 'If you choose an over-constrained slide for stiffness, budget for matched rails and careful alignment.'],
    photos: [{ f: 'Cross-slide Pittler (1).jpg', cap: 'Lathe slideways: the carriage rides on ways machined into the bed.' }, { f: 'Schema Roller bearing, crossed.svg', cap: 'Crossed rollers: alternate rollers carry load in the two directions of a vee.' }] },
  loop: { title: 'H-frame presses and bridge-type CMMs',
    how: 'Presses that need accuracy close the loop: a straight-side or H-frame press puts bed, columns and crown in one ring. Bridge-type CMMs do the same for measurement, with a closed, symmetric frame around the part.',
    steps: ['Trace the loop on a sketch: tool → structure → work → back to the tool.', 'Shorten it, and close it if access allows (O- or H-frame instead of C-frame).', 'Count the joints in the loop. Each one adds compliance in series.', 'Where it must stay open for access, make the open part deep and stiff.'],
    photos: [{ f: 'Hydraulic press.jpg', cap: 'A hydraulic press: the force loop closes through the frame.' }, { f: 'Johansson Ruby CMM.jpg', cap: 'Bridge-type coordinate measuring machine: a closed, symmetric metrology loop.' }] },
  triangles: { title: 'Gussets, struts and trusses',
    how: 'Turn bending into tension and compression by adding a diagonal: a gusset in a bracket, a strut under a shelf, or a full truss. A triangle can only change shape if one of its sides changes length.',
    steps: ['Sketch the load path from the load to the support.', 'Add a diagonal so the load travels along straight members.', 'Join members edge to edge or with gusset plates, so the joints don\'t act as hinges.', 'Check the members in compression for buckling.'],
    photos: [{ f: 'Pratt truss.svg', cap: 'Pratt truss: every panel is triangulated, so members carry only tension or compression.' }] },
  sections: { title: 'Tubes, box sections and T-slot extrusions',
    how: 'Machine frames use closed box sections and multi-cell aluminium extrusions. The material sits far from the neutral axis for bending, and the closed cells resist twisting.',
    steps: ['Find the loading: bending, torsion or both.', 'For bending, move material away from the neutral axis (deeper section, I-beam, tube).', 'For torsion, use a closed section. Never leave a slit or open seam in a part that twists.', 'Compare stiffness per kilogram, not stiffness alone.'],
    photos: [{ f: 'Extruded aluminium section x3.jpg', cap: 'Aluminium extrusions: material pushed to the outside, closed cells for torsion.' }] },
  holes: { title: 'Lightening holes in ribs, arms and castings',
    how: 'Aircraft ribs, robot arms and machine castings remove material near the neutral axis, where stress is low, and keep the flanges solid. Flanged (formed) holes also stiffen the web around each hole.',
    steps: ['Find the low-stress zones with FEA or a hand check.', 'Put holes on the neutral axis, away from load points and supports.', 'Leave enough web between holes to carry the shear.', 'Round the holes or flange their edges, so they don\'t become stress concentrations.'],
    svg: SVGX.holes, svgCap: 'The flanges carry the bending stress; holes go where the stress is near zero.' },
  stvenant: { title: 'Bolt placement around precision bores and sensors',
    how: 'Bolts, clamps and load points distort material only within a few characteristic lengths. Designers keep bolts about <b>3 plate-thicknesses</b> from a precision bore, and mount strain gauges several widths from load points, where the stress has evened out.',
    steps: ['Find the characteristic length: plate thickness, beam depth or bore diameter.', 'Keep bolts, clamps and pins 3–5 of those lengths from surfaces that must stay accurate.', 'If you can\'t, cut a relief slot or groove to break the strain path.', 'To measure a load, do the reverse: put the gauge where the stress has become uniform.'],
    svg: SVGX.stvenant, svgCap: 'The strain from a tightened bolt dies out within a few thicknesses.' },
  corners: { title: 'Fillets, relief grooves and crack-stop holes',
    how: 'Real parts get a radius at every inside corner: fillets on shaft shoulders, relief grooves next to bearing seats, and gussets on welded brackets. Photoelastic models make the stress crowding visible as tightly packed fringes.',
    steps: ['Mark every inside (re-entrant) corner on the drawing.', 'Give each one the largest fillet the mating parts allow. Use an undercut or relief groove where a bearing must sit hard against a shoulder.', 'For fatigue, look up Kt and reduce it: bigger radius, smoother transition, polished surface.', 'Drill a small hole at a crack tip to stop it growing until the part is replaced.'],
    photos: [{ f: 'Photoelasticity and color on a stressed glass plate with two marbles.jpg', cap: 'Photoelasticity: coloured fringes crowd together where stress concentrates.' }, { f: 'Stress concentration by a crack.png', cap: 'Stress concentrates at a sharp crack tip.' }] },
  stability: { title: 'Ball-screw end supports and push-rod sizing',
    how: 'Ball-screw catalogues rate buckling load and critical (whirling) speed by end support. A fixed bearing block at one end and a support block at the other raises the rating many times over a free end.',
    steps: ['Find the longest unsupported length and the end conditions (K = 2, 1 or 0.5).', 'Check P<sub>cr</sub> = π²EI/(KL)² with a safety factor of about 2–3.', 'If it\'s short, support both ends, add a steady rest, or arrange the screw to work in tension.', 'Check whirling speed too: it uses the same end-support factors.'],
    svg: SVGX.stab, svgCap: 'Supporting the far end turns a free end into a fixed one.' },
  bridge: { title: 'Trusses and arches',
    how: 'Bridges, crane booms and gantry beams get stiffness from <b>depth</b>, not mass. A truss puts its chords far apart and links them with triangulated web members; an arch carries load in compression to the supports.',
    steps: ['Decide how deep you can go: stiffness grows with depth cubed.', 'Put most material in the top and bottom chords.', 'Triangulate the web so it carries shear as tension and compression.', 'Check every compression member for buckling.'],
    photos: [{ f: 'Pratt Truss Bridge -- Deer Park.jpg', cap: 'A Pratt truss bridge: deep, light, and fully triangulated.' }, { f: 'Warren truss bridge with forces.svg', cap: 'Warren truss: members in tension and compression.', by: 'Lachlan Arthur' }] },
  arr: { title: 'Error mapping with a CMM or laser interferometer',
    how: 'Machine builders measure the repeatable errors once, with a laser interferometer, a ballbar or a calibrated artefact on a CMM, and store a compensation table in the controller. Only the non-repeatable part is left.',
    steps: ['Repeat the same move many times: the spread is repeatability, the average offset is accuracy.', 'Improve repeatability in the mechanism (preload, exact constraint, thermal stability).', 'Map the repeatable error along the axis and load it into the controller\'s compensation table.', 'Re-check after warm-up and over time: compensation only fixes what stays the same.'],
    photos: [{ f: '2361 CMM.jpg', cap: 'A coordinate measuring machine, used to measure and map machine errors.' }] },
  abbe: { title: 'Measure in line: micrometers and on-axis scales',
    how: 'Put the scale on the measurement line. Micrometers, laser interferometers aimed at the tool point, and linear encoders mounted close to the work all shrink the Abbe offset.',
    steps: ['Draw the measurement line: from the probe or tool tip along the direction you measure.', 'Put the scale or encoder on that line, or as close to it as you can.', 'If you can\'t, minimise the tilt errors of the guide, or measure the tilt and correct for it.', 'Estimate the error as offset × tilt and put it in your error budget.'],
    photos: [{ f: 'Abbe error.svg', cap: 'Abbe error in a caliper (scale offset from the jaws) and a micrometer (scale in line).', by: 'cmglee' }, { f: 'Micrometer and sliding gauge.jpg', cap: 'Micrometer and caliper side by side.' }] },
  cascade: { title: 'Short stacks and encoders near the work',
    how: 'Serial machines like knee mills and robot arms add up the angular errors of every axis. Precision designs keep the stack short, measure close to the tool, or calibrate the whole chain.',
    steps: ['Draw the stack from the base to the tool and note each axis\'s angular errors.', 'Multiply each by its distance to the tool and add them up.', 'Shorten the biggest lever arms, or move the sensor closer to the tool.', 'Calibrate what remains in software.'],
    photos: [{ f: 'Industrial robot.jpg', cap: 'An industrial robot: each joint\'s small angle error is multiplied by the reach.' }, { f: 'UNIMATE PUMA 200 Robot Arm (6202074596).jpg', cap: 'PUMA 200 six-axis arm: a classic serial chain.' }] },
  sensitive: { title: 'Setting a lathe tool: X is sensitive, height is not',
    how: 'On a lathe, the tool\'s radial (X) position sets the diameter directly, but a small error in tool height barely changes it. Machinists set height with a gauge, but spend their effort on the X offset.',
    steps: ['For each operation, ask which direction changes the result directly.', 'Put your tightest tolerances and your measurement effort in that direction.', 'Relax the tolerances in the insensitive directions; they cost money and add little.', 'Check again when the geometry changes: small diameters make height errors matter more.'],
    photos: [{ f: 'CNC lathe.webm', cap: 'A CNC lathe turning a part (video).' }] },
  budget: { title: 'Gauge blocks and an uncertainty budget',
    how: 'Calibration labs build length standards from wrung gauge blocks and track every contribution (block tolerance, temperature, wringing film) in an uncertainty budget. Machine designers do the same for every axis.',
    steps: ['List every error source along the sensitive direction.', 'Estimate each one in the same units (µm at the tool).', 'Add systematic errors; combine random, independent ones by root-sum-square.', 'Attack the largest term first, and redo the budget as the design firms up.'],
    photos: [{ f: 'Gauge block adhesion.jpg', cap: 'Gauge blocks wrung together, held only by their flat surfaces.' }, { f: 'Gauge block wringing.svg', cap: 'How gauge blocks are wrung together into a stack.' }] },
  symmetry: { title: 'Symmetric mounting, and bimetal thermostats',
    how: 'Bolt a steel rail to an aluminium beam and the pair bends when the temperature changes. Put a matching steel strip on the opposite face, or mount the rail on the neutral plane, and the bending cancels. Thermostats do the opposite on purpose.',
    steps: ['List every place where two materials are joined.', 'Ask what happens to that joint at +10 °C and −10 °C.', 'Make it symmetric about the neutral plane, or let one part slide (slotted holes, flexures).', 'Or choose materials with matching expansion.'],
    svg: SVGX.sym, svgCap: 'A bimetal bends when it warms; a symmetric sandwich only grows.' },
  reversal: { title: 'Scraping and the three-flat method',
    how: 'Surface plates and straightedges are made flat by comparing three surfaces against each other in turn (A on B, B on C, C on A). Each comparison cancels errors, so you end up better than any reference you started with.',
    steps: ['Measure the part with your instrument.', 'Flip or rotate the part (or the instrument) and measure again.', 'Add and subtract the two readings: one gives the part error, the other the instrument error.', 'Use three parts when you have no master at all.'],
    photos: [{ f: 'Surface plate.jpg', cap: 'A surface plate: the flat reference made by comparing surfaces against each other.' }] },
  golden: { title: 'Long carriages and dual-drive gantries',
    how: 'Drawer slides, linear-guide carriages and gantries keep bearing length long compared with width. Wide gantries are driven from both sides (two belts or screws) so they can\'t rack and jam.',
    steps: ['Measure the bearing length L and the width W between guides.', 'Aim for L/W ≥ 1, ideally around 1.6–2.', 'Drive as close to the middle as you can.', 'If you can\'t make it long, drive both sides.'],
    photos: [{ f: 'Linear Bearing Guide way.jpg', cap: 'A profile linear guide with its carriage.' }] },
  centers: { title: 'The ball screw goes between the rails',
    how: 'CNC axes put the ball screw midway between two rails and as close as possible to the centre of mass, so the drive force doesn\'t tilt the carriage when it accelerates.',
    steps: ['Find the centre of mass of everything that moves.', 'Find the centres of stiffness and friction of the bearings.', 'Put the drive line through (or between) them.', 'If you can\'t, use two drives, or stiffen the bearings against the moment.'],
    photos: [{ f: 'Linear-table animated.gif', cap: 'A linear table: the screw drives the carriage between its guides.' }, { f: 'BallScrews-with-detail-insets.jpg', cap: 'Ball screws, with insets of the balls recirculating in the nut.' }] },
  preload: { title: 'Angular-contact pairs and preloaded nuts',
    how: 'Angular-contact bearings are sold as matched pairs (back-to-back or face-to-face), ground so that clamping them together sets a known preload. Ball-screw nuts and linear-guide blocks get the same effect from oversized balls or a double nut.',
    steps: ['Find where clearance would cause backlash or rattle.', 'Choose preloaded parts, or add a spring or a matched pair.', 'Set the preload through a compliance (spring, spacer, flexure), not by forcing two rigid stops together.', 'Check the cost: friction, heat and shorter life.'],
    photos: [{ f: 'Angular Contact Ball Bearing.jpg', cap: 'Angular-contact ball bearing: used in pairs, clamped against each other for preload.' }] },
  flexure: { title: 'Flexure stages and compliant mechanisms',
    how: 'Nanopositioners, precision balances and many plastic snap-fits move by bending a thin blade or notch hinge. Parallel blades make a straight-line guide with no friction and no backlash.',
    steps: ['Decide the stroke and the directions that must stay stiff.', 'Lay out blades so they constrain those directions (each blade stops the 3 freedoms in its plane).', 'Size the blades: stiffness ∝ t³/L³, stress ∝ t/L².', 'Keep the stress well below fatigue limit, and cut the part in one piece (wire EDM, machining or moulding).'],
    svg: SVGX.flex, svgCap: 'Two parallel blades bend in S-shapes; the stage moves without sliding.' },
  hold: { title: 'Self-locking worm + torque limiter + Oldham, or a servo with a holding brake',
    how: 'Two proven ways to hold a load unpowered. <b>1.</b> A <b>self-locking worm gearmotor</b>, a <b>torque limiter</b> set inside its window (above FoS × load, below what the gearbox can take), an <b>Oldham coupling</b>, and an <b>output shaft on its own bearing</b> that carries the bag, so the gearbox sees torque only. <b>2.</b> A <b>servo with a spring-applied holding brake</b>, sized through the gear ratio, or a pawl or lock pin that drops in when the power goes.',
    steps: ['Work out the load torque m·g·r at the worst arm angle (horizontal) and the hold you need: FoS × m·g·r.',
      'List every part the torque passes through with the power off. The weakest one sets the hold, so size it first.',
      'For a worm, check that the lead angle is below the friction angle with margin, and don\'t rely on it under vibration. Set the limiter between FoS × load and the gearbox rating ÷ 1.5.',
      'Carry the arm on its own bearing (one double-row angular-contact bearing can also take the tilt) and join it to the gearbox with an Oldham, so the gearbox carries only torque.',
      'Check everything at the hottest ambient: motor torque falls, and many servos are only rated to 40 °C (hobby servos to about 60 °C).'],
    svg: SVGX.hold, svgCap: 'Cut the power: the spur train lets the arm fall; the self-locking worm holds it.',
    photos: [{ f: 'Worm Gear.gif', cap: 'Worm and wheel (this one has a 4-start worm). Self-locking needs a small lead angle, which usually means a single start.', lic: 'Public domain' },
      { f: 'Ratchet Gear and Pawl.gif', cap: 'Ratchet and pawl: it turns freely one way and is caught at the next tooth the other way, like a latch on an arm.', by: 'Arglin Kampling', lic: 'CC BY-SA 4.0', licUrl: CC.bysa40 }] },
  energy: { title: 'Toggle clamps, levers and gear trains',
    how: 'Toggle clamps trade a long handle stroke for a huge clamping force near the over-centre point; gearboxes trade speed for torque. Energy in equals energy out, minus friction.',
    steps: ['Draw a free-body diagram of each part: ΣF = 0, ΣM = 0.', 'Write the work balance: F<sub>in</sub>·s<sub>in</sub> × efficiency = F<sub>out</sub>·s<sub>out</sub>.', 'Pick the ratio that gives the force you need, then check the stroke left over.', 'Add friction losses and check that the result is still worth it.'],
    photos: [{ f: 'Toggle-clamp manual push-pull 3D animated.gif', cap: 'Push-pull toggle clamp: a linkage near its over-centre point gives a big force from a small push.', by: 'Silberwolf', lic: 'CC BY-SA 2.5', licUrl: CC.bysa25 }, { f: 'Gears animation.gif', cap: 'Meshing gears trade speed for torque.', lic: 'Public domain' }] },
  design: { title: 'Sketch the mechanism before the parts',
    how: 'Great mechanisms start as stick figures; Leonardo da Vinci\'s notebooks are full of them. Today the same idea is a skeleton or layout sketch in CAD, plus an FRDPARRC table, before any part is detailed.',
    steps: ['Sketch the motions and force paths as lines and joints only.', 'Write an FRDPARRC row for each function.', 'Size the "sticks" with quick analysis and an error budget.', 'Only then add cross-sections and details.'],
    photos: [{ f: 'AnimMachine à limes,Codex Atlanticus - 000R-24.gif', cap: 'An animation of Leonardo\'s file-cutting machine, built from his notebook sketch.', by: 'Bernard de Go Mars' }, { f: 'Leonardo da Vinci - Ambrosiana-Codice-Atlantico-Codex-Atlanticus-f-26-verso.jpg', cap: 'A page of the Codex Atlanticus: machines worked out as sketches first.', by: 'Leonardo da Vinci', lic: 'Public domain' }] }
};

/* ---------------- Locating pins: round, diamond, slot ---------------- */
SCENES.locate = function (ctx, cfg) {
  const Wd = new THREE.Group(); ctx.root.add(Wd); Wd.add(G3.floor(0, 26));
  const VARS = {
    two: { label: 'Two round pins', pin2: 'round', hole2: 'round', tol: 0.02, red: 1, dof: 0 },
    diamond: { label: 'Round + diamond pin', pin2: 'diamond', hole2: 'round', tol: 0.08, red: 0, dof: 0 },
    slot: { label: 'Round pin + slot', pin2: 'round', hole2: 'slotX', tol: 0.085, red: 0, dof: 0 },
    slotz: { label: 'Slot turned 90°', pin2: 'round', hole2: 'slotZ', tol: 0.02, red: 1, dof: 1 }
  };
  let vid = VARS[cfg.variant] ? cfg.variant : 'diamond', e = 0.03, tc = 0;
  const S = 2.4, rP = 0.3, rH = 0.34, EX = 4, SLOT = 0.3, baseTop = 0.6, padTop = 0.8, pinTop = 1.9, upY = 3.1; // 1 unit = 20 mm; errors drawn ×80
  const Vv = () => VARS[vid];
  const fixture = G3.box(10, 0.6, 6.6, COL.anchor); fixture.position.y = 0.3; Wd.add(fixture);
  [[-3.2, -1.5], [-3.2, 1.5], [3.4, 0]].forEach(([x, z]) => { const p = G3.cyl(0.32, 0.2, COL.good); p.position.set(x, 0.7, z); Wd.add(p); });
  function roundPin(x) {
    const g = new THREE.Group(), hgt = pinTop - baseTop - 0.12;
    const b = G3.cyl(rP, hgt, COL.steel); b.position.y = baseTop + hgt / 2;
    const c = G3.mesh(new THREE.CylinderGeometry(rP * 0.62, rP, 0.12, 28), G3.mat(COL.steel)); c.position.y = pinTop - 0.06;
    g.add(b, c); g.position.x = x; return g;
  }
  function diamondPin(x) {
    const r = rP, w = 0.06, zc = Math.sqrt(r * r - w * w), a0 = Math.asin(w / r), sh = new THREE.Shape();
    sh.moveTo(w, zc); sh.absarc(0, 0, r, Math.PI / 2 - a0, Math.PI / 2 + a0, false); sh.lineTo(-w, -zc); sh.absarc(0, 0, r, -Math.PI / 2 - a0, -Math.PI / 2 + a0, false); sh.lineTo(w, zc);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: pinTop - baseTop, bevelEnabled: false, curveSegments: 10 }); geo.rotateX(-Math.PI / 2);
    const m = G3.mesh(geo, G3.mat(COL.steel)); m.position.set(x, baseTop, 0); return m;
  }
  Wd.add(roundPin(-S));
  let pin2 = null;
  const pivot = new THREE.Group(); Wd.add(pivot);
  const part = G3.mesh(new THREE.BufferGeometry(), G3.mat(COL.body, { unique: true, transparent: true, opacity: 0.93 })); pivot.add(part);
  function partGeo() {
    // the pin is drawn true size but the error ×80, so past ±27 µm the diamond's lands would cut through the hole wall: its drawn offset stops there
    const sh = new THREE.Shape(), w = 4.2, d = 2.4, v = Vv(), x2 = S + (v.pin2 === 'diamond' ? clamp(e, -0.027, 0.027) : e) * EX;
    sh.moveTo(-w, -d); sh.lineTo(w, -d); sh.lineTo(w, d); sh.lineTo(-w, d); sh.lineTo(-w, -d);
    const h1 = new THREE.Path(); h1.absarc(-S, 0, rH, 0, Math.PI * 2, true); sh.holes.push(h1);
    const h2 = new THREE.Path();
    if (v.hole2 === 'round') h2.absarc(x2, 0, rH, 0, Math.PI * 2, true);
    else if (v.hole2 === 'slotX') { h2.moveTo(x2 - SLOT, -rH); h2.lineTo(x2 + SLOT, -rH); h2.absarc(x2 + SLOT, 0, rH, -Math.PI / 2, Math.PI / 2, false); h2.lineTo(x2 - SLOT, rH); h2.absarc(x2 - SLOT, 0, rH, Math.PI / 2, Math.PI * 1.5, false); }
    else { h2.moveTo(x2 + rH, -SLOT); h2.lineTo(x2 + rH, SLOT); h2.absarc(x2, SLOT, rH, 0, Math.PI, false); h2.lineTo(x2 - rH, -SLOT); h2.absarc(x2, -SLOT, rH, Math.PI, Math.PI * 2, false); }
    sh.holes.push(h2);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false, curveSegments: 28 }); g.rotateX(-Math.PI / 2);
    g.translate(S, 0, 0); // part origin at hole 1, so the pivot sits on pin 1
    return g;
  }
  const clampA = G3.arrow(COL.load, { r: 0.06, head: 0.28 }); Wd.add(clampA);
  const lab = (t, o) => { const l = G3.label(t, Object.assign({ size: 0.3 }, o)); Wd.add(l); return l; };
  const l1 = lab('round pin'), l2 = lab(''), lPads = lab('3 rest pads', { color: '#047857' }), lClamp = lab('clamp force', { color: '#be123c' }), lState = lab('', { size: 0.4 });
  l1.position.set(-S, pinTop, 0); l2.position.set(S, pinTop, 0); lPads.position.set(-3.2, padTop, 1.5); // pin tops, one rest pad
  let stateTxt = '';
  const shift = () => (Vv().pin2 === 'round' && Vv().hole2 !== 'slotX' ? -e * EX / 2 : 0);
  function rebuild() {
    if (pin2) { Wd.remove(pin2); G3.disposeTree(pin2); }
    pin2 = Vv().pin2 === 'diamond' ? diamondPin(S) : roundPin(S); Wd.add(pin2);
    const old = part.geometry; part.geometry = partGeo(); old.dispose();
    G3.setLabel(l2, Vv().pin2 === 'diamond' ? 'diamond pin' : Vv().hole2 === 'round' ? 'round pin 2' : 'round pin in a slot');
  }
  ctx.ui.seg('Second locating feature', Object.keys(VARS).map((id) => ({ id, label: VARS[id].label })), vid, (v) => { vid = v; rebuild(); render(); tc = 0; });
  ctx.ui.slider({ label: 'Hole-spacing error in the part', min: -0.06, max: 0.06, step: 0.002, value: e, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v * 1000) + ' µm' }, (v) => { e = v; rebuild(); render(); });
  const out = ctx.ui.out();
  function render() {
    const v = Vv(), fit = Math.abs(e) <= v.tol + 1e-9, F = (Math.abs(e) - v.tol) * 60000;
    const cons = [['3 rest pads', '3', 'lift + 2 tilts'], ['Round pin', '2', 'X and Z']];
    cons.push(v.pin2 === 'diamond' ? ['Diamond pin', '1', 'Z only: stops rotation'] : v.hole2 === 'slotX' ? ['Slot along X', '1', 'Z only: stops rotation'] : v.hole2 === 'slotZ' ? ['Slot along Z', '1', 'X again: copies pin 1'] : ['Round pin 2', '2', 'X and Z: X is redundant']);
    const n = v.pin2 === 'round' && v.hole2 === 'round' ? 7 : 6;
    let kind, title, msg;
    if (v.dof) { kind = 'bad'; title = fit ? 'Not located: it can swing about pin 1' : 'Jams, and still not located'; msg = 'A slot that points across the line between the pins stops X, which pin 1 already stops, and leaves rotation free. Point slots <b>at</b> the round pin.'; }
    else if (v.red) { kind = fit ? 'warn' : 'bad'; title = fit ? 'Fits, but over-constrained' : `Won't go on: about ${fmtN(F)} to force it`; msg = fit ? `It only fits because the ${Math.round(Math.abs(e) * 1000)} µm error is inside the ±20 µm of pin clearance. A little more and it jams.` : 'Both pins fight over the distance between them. Forced on, the pins or part bend and the part sits strained.'; }
    else { kind = 'good'; title = 'Exactly located: 0 DOF, 0 redundant'; msg = `It drops on with any hole-spacing error up to ±${Math.round(v.tol * 1000)} µm, and the second feature still stops rotation.`; }
    out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
      <div class="stats" style="margin-top:8px"><div class="stat"><div class="v">±${Math.round(v.tol * 1000)} µm</div><div class="k">hole-spacing error it accepts</div></div>
      <div class="stat"><div class="v">${v.dof ? 'free' : '±34″'}</div><div class="k">rotation repeatability</div></div>
      <div class="stat"><div class="v" style="color:${v.red ? 'var(--warn)' : 'var(--good)'}">${v.red}</div><div class="k">redundant</div></div></div>
      <div class="minihd">Constraint count</div>
      ${cons.map(([a, b, c]) => `<div class="lbar cnt"><span>${a}</span><b>${b}</b><span>${c}</span></div>`).join('')}
      <div class="sub" style="margin-top:4px">Total ${n} constraints, rank ${6 - v.dof}: <b>${v.dof} DOF</b>, <b>${v.red} redundant</b>.</div>`;
    ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
    stateTxt = fit ? (v.dof ? 'swings about pin 1' : '') : 'JAMS on the pins'; G3.setLabel(lState, stateTxt);
  }
  rebuild(); render();
  ctx.frame([6, 9.5, 10.5], [0, 0.9, 0]);
  ctx.hint('Clearances and errors drawn ×80 · drag to orbit');
  return {
    update(t, dt) {
      tc += dt; const T = 5.2, ph = tc % T, v = Vv(), fit = Math.abs(e) <= v.tol + 1e-9;
      const yT = fit ? padTop : pinTop + 0.01;
      let y = upY;
      if (ph < 1.3) y = lerp(upY, yT, ease(ph / 1.3)); else if (ph < 3.9) y = yT; else if (ph < 4.8) y = lerp(yT, upY, ease((ph - 3.9) / 0.9));
      const seated = ph >= 1.3 && ph < 3.9;
      pivot.position.set(-S + (fit ? shift() : 0), y, 0);
      const ry = v.dof && seated && fit ? 0.06 * Math.sin((ph - 1.3) * 3) : 0; // 0.06: pin 2 stays inside the straight part of the slot
      const rz = !fit && seated ? 0.012 * Math.abs(Math.sin(tc * 40)) * Math.exp(-(ph - 1.3) * 2) : 0; // the jammed part only lifts at its far end, never dips into pin 2
      pivot.rotation.set(0, ry, rz);
      part.material.color.setHex(!fit && seated ? COL.hot : COL.body);
      clampA.visible = lClamp.visible = seated && fit && !v.dof;
      // clamp presses on the centre of the part's top face (part top = y + 0.5, centre x = pivot + S)
      const cx = pivot.position.x + S;
      if (clampA.visible) { G3.setArrow(clampA, new THREE.Vector3(cx, y + 0.5 + 1.05, 0), new THREE.Vector3(0, -1, 0), 1.05); lClamp.position.set(cx, y + 0.5 + 0.525, 0); }
      lState.visible = seated && !!stateTxt; lState.position.set(cx, y + 0.5, 0); // on the part
      l1.visible = l2.visible = y + 0.5 < pinTop - 0.1; lPads.visible = y > 1.75; // a name shows only while its part is in view: the lifted part hides the pin tops, the seated part covers the pads
    }
  };
};
