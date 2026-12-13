# Known issues

These are open items from a review of every study against the [geometry rules](ARCHITECTURE.md#geometry-rules).
None of them stops a study from working, and each one is local to one scene.

## Parts that float or pass through each other

- [ ] **Load-path studies** (`scene-fea.js`): the supports are drawn one cell above the floor instead of standing on it.
- [ ] **The four-bar linkage**, *Double-crank*: the crank sweeps through the output pin.
- [ ] **A walking leg**, 4-leg walker: the inner couplers cross the crank shaft.
- [ ] **Hold a load with the power off**, latch option: the pawl does not ride on the ratchet teeth, and the latch
      servo floats.
- [ ] **The world of actuators**: the stator coils float inside the see-through motor housing.
- [ ] **Parts that float above their supports:**
  - the lathe chuck in *Sensitive directions*
  - the part in *Reciprocity & reversal*
  - the leadscrew in *Newton, levers & conservation of energy*
  - the motor in *Centres of action*
  - the carriage in *Golden rectangle & jamming drawers*

## Hard to see

- [ ] **The world of gears**, *Hand winch*: from the default camera, the drum is hidden behind its 48-tooth gear.
- [ ] **The world of gears**, *Drill gearbox*: the sun gear is hard to make out.

## Model and text

- [ ] **Pin-and-slot locating model** (`SCENES.locate` in `practice.js`): with the diamond pin, the drawn hole
      offset is clamped to ±0.027. Past that point, the picture stops following the hole-spacing error.
- [ ] **Flexures** (`SCENES.flexure`): the δ → parasitic drop label on the stage is commented out. Bring it back
      once it has a clear spot.
- [ ] **Constraint-lab presets** (`presets.js`):
  - A tip in *3-2-1 fixture locating* says "add a 4th pin".
  - A tip in *Four-legged table (wobble)* mentions "axis buttons".

  Check that the studies using these presets offer those controls.
- [ ] **Centres of action**: the pitch is now 2.5°. Check that the text quotes the same value.
