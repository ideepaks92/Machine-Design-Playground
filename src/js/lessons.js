/* =====================================================================
   Curriculum: key areas (CHAPTERS) and lessons. Each lesson = one idea, one takeaway.
   Lessons from other files push into LESSONS; App.start() orders them by area.
   ===================================================================== */
const CHAPTERS = [
  { id: 'constraint', title: 'Constraint', start: 'constraints', sub: 'Holding parts exactly', color: '#3166f0',
    take: 'Constrain each freedom exactly once. Too few constraints and the part rattles; too many and they fight each other.' },
  { id: 'structure', title: 'Structure', start: 'structures', sub: 'Where forces flow', color: '#12a37a',
    take: 'Keep the force path short, direct and closed. Stiffness comes from geometry long before it comes from material.' },
  { id: 'precision', title: 'Precision', start: 'precision', sub: 'The same right answer, every time', color: '#7a5af8',
    take: 'Find the errors that matter, stop them at the source and measure in line with the work.' },
  { id: 'motion', title: 'Bearings & drives', start: 'bearings & drives', sub: 'Guiding and driving motion', color: '#f06a1d',
    take: 'Guide one direction cleanly and stiffen all the others: proportion the bearings, drive through the centre, preload out the play.' },
  { id: 'flex', title: 'Flexures & compliant mechanisms', start: 'flexures', sub: 'Motion by bending', color: '#0ea5c6',
    take: 'Bend instead of slide. Compliance gives frictionless, repeatable motion, as long as you manage range, stiffness and stress together.' },
  { id: 'links', title: 'Linkages & mechanisms', start: 'linkages', sub: 'Shaping motion with links and pins', color: '#d63ca8',
    take: 'A few rigid links and pins can turn one rotation into almost any path. The link proportions decide what you get.' },
  { id: 'act', title: 'Actuators & dynamics', start: 'actuators', sub: 'Motors, gears and springs', color: '#e0a210',
    take: 'Pick the actuator for the job, then let the gears, springs and natural dynamics decide what the motor really has to do.' },
  { id: 'thinking', title: 'Design thinking', start: 'design thinking', sub: 'How good designers start', color: '#e5484d',
    take: 'Start from the functional requirements and a stick figure, then let free-body diagrams and analysis size the parts.' }
];

const LESSONS = [
  /* ---------------- 1 · Constraint ---------------- */
  { id: 'dof', ch: 'constraint', title: 'Six freedoms, six constraints', blurb: 'Why a part needs exactly six locators.', scene: 'constraint',
    cfg: { variants: [{ id: 'fixture321', label: '3-2-1 fixture' }] },
    idea: 'A free rigid body can move in <b>6 ways</b>: 3 slides and 3 rotations. Each well-placed constraint removes one. To leave N freedoms you need exactly <b>6 − N</b> constraints, and no more.',
    deeper: 'Each rod here is an <i>ideal constraint</i>: it stops motion only along its own line. The panel does real screw-theory math. Every constraint line is written as a 6-vector <span class="eq">[p×u, u]</span>. The <b>rank</b> of the stack is the number of freedoms removed, so <span class="eq">DOF = 6 − rank</span> and <span class="eq">redundant = n − rank</span>. This is Maxwell\'s and Blanding\'s exact-constraint rule, and Slocum\'s "for N degrees of freedom you need 6 − N bearing reaction points".' },
  { id: 'blanding', ch: 'constraint', title: 'Constraint lines & freedom lines', blurb: "Blanding's rule: rotations cross every constraint.", scene: 'constraint',
    cfg: { variants: [{ id: 'roller', label: 'Web roller' }, { id: 'veeflat', label: 'Vee-and-flat slide' }] },
    idea: "<b>Blanding's rule:</b> a body can only rotate about a line that <b>crosses every constraint line</b>. Parallel lines meet \"at infinity\", and a rotation about a line at infinity is a pure slide.",
    deeper: 'Watch the dashed purple axes. Each one passes through every active rod (or is parallel to it). That is the <i>reciprocity</i> of constraint and freedom: a constraint force does no work on any motion it permits. Blanding uses this to design by inspection. Draw the freedoms you want, then put constraint lines only where they intersect those freedom lines.' },
  { id: 'over', ch: 'constraint', title: 'Over-constraint: the wobbly table', blurb: 'Redundant constraints fight each other.', scene: 'constraint',
    cfg: { variants: [{ id: 'table4', label: 'Four-legged table' }, { id: 'door', label: 'Door on two hinges' }], misfit: 'floor' },
    idea: 'Add a constraint that removes a freedom which is <b>already removed</b> and it becomes <b>redundant</b>. Then it either rattles, or it fights the others and strains the part.',
    deeper: 'The misfit math: redundant constraints create "self-stress" states, which are sets of constraint forces in equilibrium with <i>no external load</i> (vectors s with <span class="eq">Aᵀs = 0</span>). A misfit e produces forces <span class="eq">F = k·S Sᵀ e</span>. Exactly constrained designs have no such states, so any manufacturing error just moves the part a little instead of loading it.' },
  { id: 'kinematic', ch: 'constraint', title: 'Kinematic couplings', blurb: 'Three balls, three vees, sub-micron repeatability.', scene: 'constraint',
    cfg: { variants: [{ id: 'kelvin', label: '3 balls (Kelvin)' }, { id: 'kelvin4', label: '4 balls' }], misfit: 'tolerance', reseat: true },
    idea: 'Three balls in three V-grooves make exactly <b>six contacts</b>. Lift the part off and put it back, and it finds the <b>same place every time</b>.',
    deeper: 'Kelvin\'s coupling repeats to sub-micron levels because each contact is at a single point and nothing is redundant, so there is nothing to argue about where the part sits. For good stability the groove lines should roughly bisect the angles of the ball triangle, which is why the grooves point at the centre. Maxwell\'s variant uses three radial vees. The "cone, vee and flat" (3+2+1 contacts) is another exact design.' },
  { id: 'thermal', ch: 'constraint', title: 'Thermal growth: fixed–floating', blurb: 'Why one bearing must be free to slide.', scene: 'constraint',
    cfg: { variants: [{ id: 'shaftFF', label: 'Both bearings fixed' }, { id: 'shaftFL', label: 'Fixed + floating' }], misfit: 'thermal' },
    idea: 'Everything grows when it warms. If two constraints fight over the <b>same line</b>, thermal growth turns into large forces. Let one end <b>float</b>.',
    deeper: 'Differential growth = Δα·ΔT·L. A steel shaft (12 µm/m/°C) in an aluminium housing (23 µm/m/°C) with 500 mm between bearings at +20 °C gives about 110 µm of mismatch. With 50 N/µm axial bearing stiffness that is several kN of load created out of nothing. Slocum also warns that a long shaft axially restrained at both ends can <b>buckle</b>. This is the same constraint math as the table, with temperature supplying the misfit.' },
  { id: 'coupling', ch: 'constraint', title: 'Coupling a vertical motor to its load', blurb: 'Pass torque through the motor shaft, not loads.', scene: 'coupling',
    idea: 'A motor\'s bearings are sized for its own rotor, not for your machine. Give the driven body <b>its own bearings</b> (a locating pair for the axial load, a floating bearing for the radial load) and join it to the motor with a coupling that passes <b>torque only</b>.',
    real: 'Vertical pumps and mixers sit on a motor stand, or have a thrust bearing in the pump, so the motor only supplies torque. CNC and 3D-printer Z axes put a fixed bearing block at the leadscrew end and join it to the motor with a bellows or jaw coupling. Servo catalogues list allowable shaft loads: a typical 400 W servo allows only about 245 N radial and 74 N axial.',
    tries: ['This is the naive design: the body hangs on the motor shaft. Push the side load to 100 N and watch the <b>rear</b> bearing go red first, because the side load acts on a long lever.',
      'Choose <b>Its own bearings</b> but keep the rigid coupling. Now 0.05 mm of offset loads the motor harder than the whole body did: two bearing sets are fighting over one shaft line.',
      'Pick <b>Bellows</b>. The same misalignment now costs a few newtons, and the weight goes into the housing\'s angular-contact pair instead of the motor.',
      'Try <b>Oldham</b> and raise the angle past 0.5°. An Oldham coupling takes offset, not angle, so it binds.',
      'Go back to <b>The motor shaft</b> and choose a jaw coupling. What is holding the body up now?'],
    deeper: 'The coupling puts a force P and a moment M on the motor shaft c = 40 mm below the front bearing; the bearings are a = 80 mm apart. Front bearing <span class="eq">R<sub>F</sub> = (P(a+c) + M)/a</span>, rear <span class="eq">R<sub>R</sub> = (Pc + M)/a</span>, so the rear bearing feels moments first. A rigid coupling forces two shafts that each have two bearings into line: <span class="eq">[P, M] = (C<sub>motor</sub> + C<sub>driven</sub>)⁻¹·[offset, angle]</span>, using the 2×2 compliance of each shaft and its bearings. Axially it puts two locating bearings on one line, which is the fixed–fixed shaft from the previous study. Constraint count: motor 5 + housing 5 + rigid coupling 6 = 16 on two bodies with rank 11, so 5 are redundant. A torque-only coupling adds 1 (none redundant). An Oldham adds 3 (torque and both tilts), so angle still fights. Coupling stiffnesses are representative of ~14 mm bore catalogue parts, not a specific product. Life uses <span class="eq">L ∝ (C/P)³</span>, treating the allowable loads as the 20,000 h rating.' },
  { id: 'elastic', ch: 'constraint', title: 'Elastic averaging', blurb: 'The deliberate opposite: many compliant contacts.', scene: 'elastic',
    idea: 'Instead of exactly six contacts, use <b>many compliant ones</b>. Their individual errors average out (≈ σ/√N), as long as the parts can flex without fighting too hard.',
    real: 'LEGO bricks, curvic and Hirth couplings on machine-tool turrets, five-legged office chairs, gecko feet, bolt circles, and windshield-wiper blades.',
    tries: ['Switch from 3 to 36 contacts and press "New random errors" a few times. Watch how much the plate wanders.', 'Notice the trade: with more than 3 contacts the contact forces start to fight. Elastic averaging needs compliance and preload.'],
    deeper: 'Slocum describes elastic averaging as "applying reciprocity to exact constraint". It gives up determinism in exchange for stiffness, load capacity and averaging. It works best with preload, compliant elements and a run-in (lapping) period, and it is sensitive to dirt.' },
  { id: 'build', ch: 'constraint', title: 'Challenge: design a slide', blurb: 'Constrain a block so it can only slide.', scene: 'constraint',
    cfg: { variants: [{ id: 'blank', label: 'Your design' }, { id: 'veeflat', label: 'Vee & flat' }, { id: 'guide4', label: '4-block guide' }], edit: true },
    idea: 'Your turn. Use <b>＋ Add constraint</b> to place exactly five constraints so the block can <b>only slide along X</b>. Then compare your design with two real ones.',
    deeper: 'Many answers work. One is three vertical (Y) constraints in a triangle under the block plus two Z constraints at different X positions on one side. Avoid patterns where three lines meet at one point or all lie in one plane parallel to X, because those leave a rotation free.' },

  /* ---------------- 2 · Structure ---------------- */
  { id: 'loop', ch: 'structure', title: 'Structural loops', blurb: 'Short, closed force paths are stiff.', scene: 'fea',
    cfg: { variants: [{ id: 'cframe', label: 'C-frame (open)' }, { id: 'oframe', label: 'O-frame (closed)' }], view: 'stress', tool: 'block' },
    idea: 'The <b>structural loop</b> is the path the force takes from the tool, through the machine, to the work. Short, closed loops are stiff and accurate. Long, open loops are not.',
    deeper: 'This is a live 2D finite-element model: plane stress, 25 mm steel blocks, incompatible-mode quads. With two equal and opposite loads, the stiffness shown is the <i>loop</i> stiffness: F divided by how much the tool and work separate. Slocum: "All along the loop, F = kx rules!" Every joint and member in the loop adds compliance in series.' },
  { id: 'triangles', ch: 'structure', title: 'Load paths & triangles', blurb: 'Turn bending into tension and compression.', scene: 'fea',
    cfg: { variants: [{ id: 'bracket', label: '' }], view: 'flow', tool: 'block' },
    idea: 'Force takes the <b>stiffest path</b> available. Bending is an inefficient path. A triangle turns it into <b>tension and compression</b>, which uses material far more effectively.',
    deeper: 'In Force-flow view each bar shows a principal stress: red is tension, blue is compression, and the length shows magnitude. A good structure shows long, straight, uninterrupted flow lines from the load to the support. Blocks that touch only at a corner form a <b>hinge</b>, so join them edge-to-edge or use wedges.' },
  { id: 'sections', ch: 'structure', title: 'Shape beats size: the parallel-axis theorem', blurb: 'Same mass, 10× the stiffness.', scene: 'sections',
    idea: 'Stiffness grows with the <b>square of the distance</b> of material from the neutral axis. With the same mass of steel, a tube or I-beam can be many times stiffer than a solid bar.',
    real: 'Bicycle frames, machine-tool columns (closed box castings), truss towers, and I-beams in buildings. A cardboard tube twists easily once it is slit lengthwise.',
    tries: ['Increase the size of the tube and watch the bending bar grow.', 'Switch to "Twist it" and compare the tube with the slit tube.', 'The I-beam is great in bending but poor in torsion. When would you still pick it?'],
    deeper: '<span class="eq">I = Σ(I₀ + A·d²)</span>. Closed sections carry torsion by a shear flow around the loop: Bredt, <span class="eq">J = 4A²t/perimeter</span>. Open sections only have <span class="eq">J ≈ Σ b·t³/3</span>, which is tiny when t is small. Machine bases and structural members are closed boxes for this reason.' },
  { id: 'holes', ch: 'structure', title: 'Put material where it works', blurb: 'Lightening holes near the neutral axis.', scene: 'fea',
    cfg: { variants: [{ id: 'holes', label: '' }], view: 'flow', tool: 'erase' },
    idea: 'In a bent beam the <b>top and bottom</b> do the work and the <b>middle</b> barely does. Removing material from the middle saves weight and costs very little stiffness.',
    deeper: 'Compare: 16 blocks removed from the neutral-axis rows keep more than 90% of the stiffness, while the same 16 blocks from the top flange lose more than half. Leave enough web between holes to carry shear, or the beam turns into a weak "Vierendeel" frame.' },
  { id: 'stvenant', ch: 'structure', title: "Saint-Venant's principle", blurb: 'Local effects fade within a few widths.', scene: 'fea',
    cfg: { variants: [{ id: 'stvenant', label: '' }], view: 'stress', tool: 'view', stvenant: true },
    idea: 'The local effects of a load die out within a few <b>characteristic dimensions</b>. To avoid feeling a load, stay 3–5 widths away. To control something, span 3–5 widths.',
    deeper: 'Slocum calls Saint-Venant "one of the most powerful principles in your drawer". Examples: keep bolts about 3 plate-thicknesses from precision bores (strain cones), anchor a cantilevered column over about 3× its base area, and give linear bearings a length/diameter ratio above 1 (1.6:1 is very good, 3:1 is "awesome").' },
  { id: 'corners', ch: 'structure', title: 'Stress concentrations', blurb: 'Sharp inside corners are where cracks start.', scene: 'fea',
    cfg: { variants: [{ id: 'lbracket', label: '' }], view: 'stress', tool: 'w4' },
    idea: 'Force-flow lines crowd together where they must turn a <b>sharp inside corner</b>, so stress concentrates there. Fillets and gussets let the flow turn gradually.',
    deeper: 'A theoretically sharp re-entrant corner has infinite elastic stress, and FEA keeps finding higher peaks as the mesh is refined. Real parts need a radius. For fatigue the concentration factor Kt matters most, and Kt ≈ 1 + 2√(a/ρ) for a notch of depth a and root radius ρ.' },
  { id: 'stability', ch: 'structure', title: 'Stability & buckling', blurb: 'Slender columns fail sideways.', scene: 'buckling',
    idea: 'Every system is <b>stable, neutral or unstable</b>. Compress a slender column and tiny sideways wobbles get amplified until, at the critical load, it buckles. End supports change that load 16×.',
    real: 'Long ballscrews (often supported fixed–fixed), push-rods, pipettes, slender machine columns, and snap-fits (which use instability on purpose). Some fire sprinklers are triggered by a soft column buckling.',
    tries: ['Slowly raise the load toward P<sub>cr</sub> and watch the amplification factor grow.', 'Switch from fixed–free to fixed–fixed at the same load.'],
    deeper: 'Euler: <span class="eq">P<sub>cr</sub> = π²EI/(KL)²</span>, with K = 2 (fixed–free), 1 (pinned–pinned) and 0.5 (fixed–fixed). An initial crookedness δ₀ grows as <span class="eq">δ = δ₀/(1 − P/P<sub>cr</sub>)</span>, so a column at 50% of P<sub>cr</sub> already doubles its imperfections.' },
  { id: 'bridge', ch: 'structure', title: 'Challenge: bridge & sandbox', blurb: 'Most stiffness for the fewest blocks.', scene: 'fea',
    cfg: { variants: [{ id: 'bridge', label: 'Bridge challenge' }, { id: 'sandbox', label: 'Sandbox' }], view: 'flow', tool: 'block', sandbox: true },
    idea: 'Bending stiffness grows with the <b>cube of depth</b>. Spend your 40 blocks on depth (an arch or a truss) rather than on thickness.',
    deeper: 'In the sandbox you can also place ⚓ supports and ↓ loads. Clicking a load corner again turns it, and a 4th click removes it. Try building a C-frame and an O-frame from scratch, or a robot arm.' },

  /* ---------------- 3 · Precision ---------------- */
  { id: 'arr', ch: 'precision', title: 'Accuracy, repeatability, resolution', blurb: 'Three different questions about a machine.', scene: 'arr',
    idea: '<b>Accuracy</b>: is it right on average? <b>Repeatability</b>: does it give the same answer each time? <b>Resolution</b>: how small a step can it make? Repeatability matters most, because a repeatable error can be calibrated out.',
    real: 'CNC machines, CMMs and robots are error-mapped. Their repeatable errors are measured once and compensated in the controller. Random errors cannot be compensated.',
    tries: ['Click "Repeatable, not accurate". This machine can be fixed in software.', 'Click "Accurate on average only". No calibration can fix it.'],
    deeper: 'Slocum: "Accuracy is the ability to tell the truth; repeatability is the ability to tell the same story each time; resolution is the detail to which you tell the story." Repeatability comes from mechanical design (preload, exact constraint, thermal stability). Accuracy can often be bought later with sensors and mapping.' },
  { id: 'abbe', ch: 'precision', title: "Abbe's principle", blurb: 'An offset turns tiny tilts into big errors.', scene: 'abbe',
    idea: 'Tiny angular errors are <b>multiplied by distance</b>. If the scale is offset from the point being measured by h, a tilt θ causes an error h·tanθ. Put the scale <b>in line</b> with the measurement.',
    real: 'A vernier caliper breaks Abbe\'s principle (its scale is offset from the jaws). A micrometer obeys it (spindle and screw are on one axis). That is one reason micrometers are more accurate.',
    tries: ['With the caliper, double the offset. The error doubles.', 'Switch to the micrometer. The same tilt now gives a nanometre-level cosine error.'],
    deeper: 'Ernst Abbe (Zeiss, 1890): "the measuring system must be placed coaxially with the axis along which displacement is measured". Offset gives a sine error <span class="eq">h·sinθ</span>, which is <i>first order</i> in θ. In line gives a cosine error <span class="eq">L(1 − cosθ) ≈ Lθ²/2</span>, which is second order. Bryan extended this to straightness measurement.' },
  { id: 'cascade', ch: 'precision', title: 'Cascading errors', blurb: 'Tall stacks amplify every wobble.', scene: 'cascade',
    idea: 'Angular errors <b>stack up</b> through a machine. A carriage that pitches a few arc-seconds puts a tool on top of a tall column out of position by microns.',
    real: 'Knee mills, tall robot arms, vertical lathes, and 3D printers with tall Z-axes. Precision machines keep stacks short and place the encoders near the work.',
    tries: ['Raise the tool height and watch the red trace grow.', 'Move the scale up to tool height. The controller now sees (and can correct) the error.'],
    deeper: 'Error at the tool ≈ Σ (offset × angular error) through every axis in the stack. This is why the <b>error budget</b> (two studies on) tracks both linear and angular errors of each axis, and why designers "measure near the source".' },
  { id: 'sensitive', ch: 'precision', title: 'Sensitive directions', blurb: 'Some directions matter far more than others.', scene: 'sensitive',
    idea: 'An error matters only in a <b>sensitive direction</b>. On a lathe, a tool error toward the axis changes the diameter directly. The same error up or down barely matters.',
    real: 'Lathe tool centre height, grinding-wheel infeed, CMM probe approach direction, and wafer-stage focus (Z) versus scan (X).',
    tries: ['Set 100 µm of error and switch between radial and tangential.'],
    deeper: 'Radial: diameter error = 2δ. Tangential: radius grows only by <span class="eq">√(R² + δ²) − R ≈ δ²/2R</span>, which is second order. Spend your accuracy budget on the sensitive directions and relax the rest.' },
  { id: 'budget', ch: 'precision', title: 'The error budget', blurb: 'Find the biggest lever before you design.', scene: 'budget',
    idea: 'List every error source and combine them. The worst case simply adds them. The <b>root-sum-square</b> of independent errors is the probable total. The biggest term is where your effort pays off.',
    real: 'Every precision machine, from wafer steppers and diamond-turning lathes to CMMs and telescopes, is designed against an error budget spreadsheet.',
    tries: ['Halve the largest error, then halve the smallest. Compare the drop in RSS.'],
    deeper: 'RSS = √(Σ eᵢ²), valid for independent, random errors. Systematic errors are usually added arithmetically, and many budgets report the average of sum and RSS. Slocum builds the budget at the stick-figure stage to decide which error to attack first.' },
  { id: 'symmetry', ch: 'precision', title: 'Symmetry & thermal stability', blurb: 'Bimetal bending and how to stop it.', scene: 'symmetry',
    idea: 'Two materials that grow at different rates <b>bend like a bimetal strip</b> when the temperature changes. Symmetry cancels it.',
    real: 'Steel linear rails bolted to aluminium extrusions (robots, 3D printers), granite bases with steel inserts, and bimetal thermostats, which use the effect on purpose.',
    tries: ['Slide the temperature to +10 °C, then switch to the symmetric layout.'],
    deeper: 'Slocum: steel rails on aluminium can be placed on the plane of the neutral axis or balanced by steel on the opposite side. The curvature here uses Timoshenko\'s bimetal formula with E<sub>steel</sub>/E<sub>Al</sub> ≈ 2.9. Symmetry can also hurt: heating a structure uniformly to remove a gradient makes the whole thing grow. Always ask, "can symmetry help or hurt this design?"' },
  { id: 'reversal', ch: 'precision', title: 'Reciprocity & reversal', blurb: 'Measure better than your instrument.', scene: 'reversal',
    idea: '<b>Reversal</b>: measure, flip the part, measure again. The part error changes sign but the instrument error does not, so the two can be separated <b>exactly</b>.',
    real: 'Calibrating straightedges and squares, spindle-error separation (Donaldson reversal), the three-flat method used to scrape the first truly flat surfaces, and rails ground side-by-side then installed end-to-end.',
    tries: ['Step through ① → ② → ③ and compare the recovered part (green) with the reading.'],
    deeper: 'Maxwell\'s reciprocity theorem: the deflection at B from a load at A equals the deflection at A from the same load at B. Slocum extends "reciprocity" to a habit of mind: turn the problem around, work backwards, and make a detrimental effect cancel itself.' },

  /* ---------------- 4 · Motion ---------------- */
  { id: 'golden', ch: 'motion', title: 'Golden rectangle & jamming drawers', blurb: 'Bearing proportions and the sticky drawer.', scene: 'drawer',
    idea: 'Push a slide off-centre and it twists in its guides. Friction can then <b>jam</b> it. Long bearings (L/W ≥ 1, ideally ≈ 1.6:1) and drives near the centre keep it sliding.',
    real: 'Wide kitchen drawers pulled by one knob, sliding patio doors, and 3D-printer gantries driven by a single belt on one side (they rack). If L/W < 1, Slocum says to drive both sides.',
    tries: ['Set L to 150 mm and push at the edge (200 mm). It jams.', 'Now lengthen the bearing to 650 mm (≈ 1.6:1). It slides again.', 'Or keep it short and choose "Both sides (balanced)".'],
    deeper: 'Moment balance: P·e = N·L, so the side friction is <span class="eq">2μN = 2μPe/L</span>. The slide jams when <span class="eq">2μe/L ≥ 1</span>, no matter how hard you push. Slocum\'s rule of thumb: bearing spacing length:width of at least 1:1, try 2:1 first, and 1.618:1 (the golden rectangle) for compact designs.' },
  { id: 'centers', ch: 'motion', title: 'Centres of action', blurb: 'Drive through the centre of mass.', scene: 'centers',
    idea: 'Every body has a <b>centre of mass, of stiffness and of friction</b>. A force applied away from these creates a moment that tilts the carriage. Drive through them.',
    real: 'Machine-tool ballscrews sit between the rails, close to the centre of friction and stiffness. High-acceleration stages drive through the centre of mass to avoid pitching.',
    tries: ['Press "Drive through the centre of mass" and watch the pitching stop.'],
    deeper: 'Pitch moment <span class="eq">M = m·a·(h<sub>cg</sub> − h<sub>drive</sub>)</span>. The carriage tilts by M/k<sub>θ</sub>, and Abbe multiplies that by the tool height. Centres of mass, stiffness and friction are rarely in the same place, so designers balance them, or use two drives.' },
  { id: 'preload', ch: 'motion', title: 'Preload', blurb: 'Squeeze out the backlash.', scene: 'preload',
    idea: 'Clearance means <b>backlash</b>: the part rattles before anything resists it. <b>Preload</b> squeezes the parts together, so there is no rattle and the stiffness doubles.',
    real: 'Preloaded ball bearings and linear guides, anti-backlash ballscrew nuts, gear trains, and bolted joints (bolts are preloaded springs).',
    tries: ['Start with clearance (negative preload) and watch it rattle.', 'Add preload. The slope of the force–displacement line doubles until one side lifts off.'],
    deeper: 'With two springs of stiffness k preloaded by Δ, stiffness is 2k up to a load of 2kΔ, then k. Slocum warns that preload must come through a compliance that tolerates errors, or it becomes over-constraint. Too much preload costs friction, heat and life.' },
  { id: 'flexure', ch: 'flex', title: 'Flexures', blurb: 'Frictionless motion by bending.', scene: 'flexure',
    idea: 'A <b>flexure</b> moves by bending instead of sliding. That means no friction, no backlash, no wear, and nanometre repeatability, at the cost of limited stroke and a spring force.',
    real: 'Nanopositioning and AFM stages, MEMS accelerometers and gyros, precision weighing balances, optical mounts, and compliant mechanisms in consumer products.',
    tries: ['Shorten the blades. Stiffness rises as 1/L³ and stress rises quickly.', 'Increase the stroke until the stress gets close to yield.'],
    deeper: 'Parallel-blade flexure: <span class="eq">k = 24EI/L³</span>, blade stress <span class="eq">σ = 3Etδ/L²</span>, parasitic drop <span class="eq">≈ 0.6δ²/L</span>. In constraint terms a thin blade constrains the 3 freedoms in its plane and frees the other 3, so flexures are exact-constraint design made from springs.' },
  { id: 'hold', ch: 'act', title: 'Challenge: hold a load with the power off', blurb: 'Self-locking worm, brake or latch, with margin and at temperature.', scene: 'hold',
    idea: 'A motor swings an arm with a bag on the end. While powered, the motor only has to pass <b>torque</b>. When the power goes, something else must <b>hold</b> the load torque with margin, at temperature, and the bag\'s <b>weight</b> must go into a bearing, not the gearbox.',
    real: 'Tilt heads, flaps, lift gates, hospital beds and robot joints all have to stay put unpowered. Small actuators often use a self-locking worm plus a torque limiter. Robot joints and vertical axes use servos with spring-applied holding brakes. Ratchets and lock pins are used where a few fixed positions are enough.',
    tries: ['Start with the <b>Spur gearmotor</b>. It lifts the bag, then drops it the moment the power goes, because a spur train back-drives.',
      'Pick <b>Worm + torque limiter</b>. The factory 3.8 N·m slip setting holds the 2.65 N·m load, but only at FoS 1.43. Press <b>Put the limiter in the window</b>.',
      'Choose FoS <b>2.0×</b>. The window closes: the limiter must slip above 5.3 N·m, but below 6.9 ÷ 1.5 = 4.6 N·m to protect the gearbox. Raise the gearbox rating to see what size you need.',
      'Switch to <b>Vibration & knocks</b>. At a 4° lead angle the worm starts to creep. Bring the lead angle below the friction angle.',
      'Hang the arm on <b>the gearbox shaft</b>. The bag now bends the small gearbox shaft and the limiter. Put it back on its own bearing with the Oldham.',
      'Try <b>Servo + brake</b> at 70 °C, then <b>Servo + latch</b> with an unplanned power cut.'],
    deeper: 'Load torque <span class="eq">T = m·g·r</span> = 2.7 × 9.81 × 0.100 = 2.65 N·m; the hold needed is <span class="eq">FoS × T</span>. With the power off, the torque passes through a chain of parts, and the <b>weakest link</b> sets the hold. A worm self-locks when <span class="eq">tan λ ≤ μ/cos α<sub>n</sub></span> (lead angle below the friction angle φ). Back-drive efficiency is <span class="eq">tan(λ−φ)/tan λ</span>, forward efficiency <span class="eq">tan λ/tan(λ+φ)</span>, so any self-locking worm is less than 50% efficient. The model uses μ = 0.09 static (0.06 running) and halves it under vibration, because vibration can let a worm creep; makers don\'t treat self-locking as a brake. Torque-limiter window: <span class="eq">FoS·T ≤ T<sub>slip</sub> ≤ T<sub>gearbox</sub>/1.5</span>, and above the 1.25·T needed to lift. The limiter also caps shock from a knock on the arm or a sudden stall. Brake: <span class="eq">hold = T<sub>brake</sub> × N</span>, ignoring gear friction (conservative). Latch drop: <span class="eq">E = T·sin(pitch)</span>, peak torque <span class="eq">T + √(2·E·k)</span> with k = 200 N·m/rad of arm and pawl compliance. Temperature: a brushed motor at fixed voltage keeps <span class="eq">(1 − 0.002ΔT)/(1 + 0.0039ΔT)</span> of its torque (magnet and copper): 75% at 70 °C. Servo continuous torque is scaled by <span class="eq">√((155 − T)/115)</span> above 40 °C. Gearbox allowable overhung loads (50 N for a small gearmotor, 150 N for a planetary, at 10 mm), the 18 N·m Oldham disc and the 0.25 to 0.4 N·m back-drive drags are representative values, not a specific product.' },

  /* ---------------- 5 · Design thinking ---------------- */
  { id: 'energy', ch: 'thinking', title: "Newton, levers & conservation of energy", blurb: 'Free-body diagrams; force traded for distance.', scene: 'energy',
    idea: 'Every part must be in <b>force and moment balance</b>, and a free-body diagram shows how. Energy in equals energy out (minus losses), so a mechanism only <b>trades force for distance</b>.',
    real: 'Levers, gearboxes, leadscrews, toggle clamps, and the robot competitions in MIT 2.007, where power and energy budgets decide what is possible.',
    tries: ['Move the fulcrum toward the load and see the force gain, then the lost stroke.', 'Switch to the leadscrew and compare a sliding nut with a ballscrew.'],
    deeper: '<span class="eq">ΣF = 0, ΣM = 0</span> for every free body. Leadscrew thrust is <span class="eq">F = 2πηΓ/ℓ</span>. Slocum starts nearly every design review with a free-body diagram of every component: "In order to properly constrain a component, one has to understand how it is loaded."' },
  { id: 'design', ch: 'thinking', title: "Stick figures, FRDPARRC & Occam's razor", blurb: 'How to start a design.', scene: 'design',
    idea: 'Start with a <b>stick figure</b> of the motions and force paths, organise ideas with <b>FRDPARRC</b>, and keep it simple (<b>Occam\'s razor</b>). Detail comes last.',
    real: 'Slocum\'s design process in MIT 2.007 and 2.75 (Precision Machine Design): from strategy to concepts to modules to components, with an FRDPARRC table and an error budget at every level.',
    tries: ['Press "Flesh it out" to see how the stick figure becomes structure.', 'Read the FRDPARRC example and write one for a machine you know.'],
    deeper: 'FRDPARRC = Functional Requirements, Design Parameters, Analysis, References, Risks, Countermeasures. The stick figure fixes sensitive directions, coordinate systems and structural loops before cross-sections are chosen, so the error budget and load analysis can size each "stick" deterministically.' }
];

/* One-sentence takeaway per lesson (lessons in other files carry their own `take`). */
const TAKEAWAYS = {
  dof: 'A rigid body has six freedoms. Use exactly 6 − N well-placed constraints to leave N of them free.',
  blanding: 'A body can only rotate about a line that crosses every constraint line. Parallel constraint lines leave a slide.',
  over: 'A redundant constraint never adds certainty: it either rattles or fights the others and strains the part.',
  kinematic: 'Three balls in three vees make exactly six contacts, so the part returns to the same place every time.',
  thermal: 'Let one bearing float. Two fixed ends turn ordinary thermal growth into large, hidden forces.',
  coupling: 'Give the driven body its own bearings and join it to the motor with a coupling that passes torque only.',
  elastic: 'Many compliant contacts average out their errors (about σ/√N), trading determinism for stiffness and load capacity.',
  build: 'Five independent constraints, placed so that none share a point or a plane, leave exactly one clean slide.',
  loop: 'Keep the structural loop short and closed: every joint and member in the force path adds compliance.',
  triangles: 'Force takes the stiffest path. Triangles turn bending into tension and compression, which is far stiffer.',
  sections: 'Put material far from the neutral axis: the same mass gives many times the stiffness. Close the section to resist twist.',
  holes: 'Take material out near the neutral axis, not from the flanges: you save weight and keep most of the stiffness.',
  stvenant: 'Local load effects fade within 3–5 characteristic widths. Stay that far away to avoid them, or span that far to control them.',
  corners: 'Sharp inside corners crowd the force flow and concentrate stress. Fillets and gussets let it turn smoothly.',
  stability: 'Slender columns buckle long before they reach their strength, and the end supports change the buckling load sixteenfold.',
  bridge: 'Spend material on depth, not thickness: bending stiffness grows with the cube of depth.',
  arr: 'Design for repeatability. A repeatable error can be mapped out later; a random one cannot.',
  abbe: 'Put the scale in line with the point you measure. Any offset multiplies every tilt into a first-order error.',
  cascade: 'Angular errors grow with height. Keep stacks short and measure close to the tool.',
  sensitive: 'Spend accuracy only on the sensitive direction. Errors at right angles to it are second order.',
  budget: 'List every error and combine them. Shrinking the biggest term is the only thing that moves the total.',
  symmetry: 'Two materials that grow at different rates bend like a bimetal strip. Symmetry cancels the bending.',
  reversal: 'Measure, flip, measure again: the part error changes sign and the instrument error does not, so they separate exactly.',
  golden: 'Keep bearing length at least equal to width (ideally about 1.6:1) and drive near the centre, or the slide jams.',
  centers: 'Drive through the centres of mass, stiffness and friction, or every acceleration tilts the carriage.',
  preload: 'Preload removes backlash and doubles stiffness until one side lifts off. Apply it through a compliance.',
  flexure: 'A flexure moves by bending, not sliding: no friction, backlash or wear, in exchange for limited stroke and a spring force.',
  hold: 'With the power off, the weakest link in the torque path sets the hold. Size it with margin and at temperature, and carry the weight in a bearing.',
  energy: 'Every part is in force and moment balance, and a mechanism only trades force for distance.',
  design: 'Start with a stick figure of the motions and force paths. Detail comes last, sized by the analysis.'
};

// People whose work the studies draw on. url = their page on their university's website (none found for Blanding).
const PEOPLE = [
  { name: 'Alexander Slocum', org: 'MIT', url: 'https://meche.mit.edu/people/faculty/slocum@mit.edu', work: 'FUNdaMENTALs of Design; Precision Machine Design' },
  { name: 'Douglass Blanding', org: '', url: '', work: 'Exact Constraint: Machine Design Using Kinematic Principles' },
  { name: 'Shorya Awtar', org: 'University of Michigan', url: 'https://me.engin.umich.edu/people/faculty/shorya-awtar/', work: 'flexure mechanisms and the beam constraint model' },
  { name: 'Sridhar Kota', org: 'University of Michigan, emeritus', url: 'https://me.engin.umich.edu/people/faculty/sridhar-kota/', work: 'compliant mechanisms and distributed compliance' },
  { name: 'Anurag Purwar', org: 'Stony Brook University', url: 'https://www.stonybrook.edu/mechanical-engineering/people/anurag_purwar_profile.html', work: 'linkage synthesis and MotionGen' },
  { name: 'C. David Remy', org: 'University of Stuttgart', url: 'https://www.iams.uni-stuttgart.de/institute/team/Remy-00005/', work: 'actuation and natural dynamics in legged robots' }
];
const personLink = (name) => { const p = PEOPLE.find((q) => q.name === name); return p && p.url ? `<a href="${p.url}" target="_blank" rel="noopener">${name}</a>` : name; };

const ABOUT_HTML = `
<div class="about-in">
 <div class="ab-top">
  <div><div class="eyebrow">About</div><h2>Built to turn principles into intuition.</h2></div>
  <p>Each study is one idea: a live model you can move, a verdict that updates as you change it, one takeaway, and the real hardware or method that uses it. Animations exaggerate motion so you can see it; the numbers come from the stated models.</p>
 </div>
 <div class="ab-cols">
  <div><h4>Who it's for</h4><ul>
   <li><b>Engineers</b> moving into precision, mechatronic or robot design</li>
   <li><b>Robotics and hardware teams</b> building and debugging real machines</li>
   <li><b>Students and educators</b> in machine design and mechatronics</li></ul></div>
  <div><h4>Under the hood</h4><ul>
   <li><b>Constraint:</b> screw-theory rank analysis, freedom axes, self-stress states and misfit forces</li>
   <li><b>Structure:</b> live plane-stress finite elements, checked against beam theory</li>
   <li><b>Flexures, linkages and drives:</b> beam-constraint and pseudo-rigid-body models, four-bar kinematics and synthesis, involute gearing, actuator dynamics</li>
   <li><b>Everything else:</b> closed-form engineering equations, with assumptions stated in each study</li></ul></div>
  <div><h4>Drawing on the work of</h4><ul>
   ${PEOPLE.map((p) => `<li><b>${personLink(p.name)}</b>${p.org ? ` <i>${p.org}</i>` : ''} · ${p.work}</li>`).join('\n   ')}
   <li><b>Maxwell, Kelvin, Abbe, Saint-Venant, Euler</b> · the classics behind it all</li></ul></div>
 </div>
 <p class="fine">Assumptions: ideal rigid constraints, linear-elastic materials and representative values where a real product would vary; each study says which. Photos and animations in the "In practice" cards come from Wikimedia Commons and carry their authors' credits and licences. This is an independent project and is not affiliated with or endorsed by the people or institutions named.</p>
</div>`;
