// Unit tests for the math core (src/js/math.js has no DOM and no three.js, so Node can load it).
// Run: node --test tests/math.test.js   (Node 18 or newer)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const MD = require('../src/js/math.js');

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

// An ideal constraint is a line of action: a point p and a direction u.
const c = (p, u) => ({ p, u });
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
// A 3-2-1 fixture for a block centred on the origin: 3 supports under it, 2 on one side, 1 on the end.
const base = [c([-1, 0, -1], UP), c([1, 0, -1], UP), c([0, 0, 1], UP)];
const side = [c([-1, 0.5, -0.5], X), c([-1, 0.5, 0.5], X)];
const end = [c([0, 0.5, -1], Z)];

test('3-2-1 fixture: six constraints remove all six freedoms, none redundant', () => {
  const a = MD.analyzeConstraints([...base, ...side, ...end]);
  assert.equal(a.rank, 6);
  assert.equal(a.dof, 0);
  assert.equal(a.redundant, 0);
});

test('three supports under the base leave two slides and a rotation about the vertical', () => {
  const a = MD.analyzeConstraints(base);
  assert.equal(a.dof, 3);
  assert.equal(a.freedoms.filter((f) => f.kind === 'T').length, 2);
  const rot = a.freedoms.filter((f) => f.kind === 'R');
  assert.equal(rot.length, 1);
  assert.ok(near(Math.abs(rot[0].dir[1]), 1), 'rotation axis is vertical');
});

test('taking one side locator away frees exactly one rotation', () => {
  const a = MD.analyzeConstraints([...base, side[0], ...end]);
  assert.equal(a.dof, 1);
  assert.equal(a.redundant, 0);
  assert.equal(a.freedoms.length, 1);
  assert.equal(a.freedoms[0].kind, 'R');
});

test('a fourth support under the base is redundant, and all four supports fight (the wobbly table)', () => {
  const a = MD.analyzeConstraints([...base, c([1, 0, 1], UP), ...side, ...end]);
  assert.equal(a.dof, 0);
  assert.equal(a.redundant, 1);
  assert.deepEqual(a.fighting, [true, true, true, true, false, false, false]);
});

test('a tube is far stiffer in bending than a solid rod of the same area', () => {
  const A = (Math.PI * 10 ** 2) / 4; // a 10 mm rod
  const rod = MD.sectionProps('round', 0, A), tube = MD.sectionProps('tube', 20, A);
  assert.ok(near(rod.D, 10));
  assert.ok(near(rod.I, (Math.PI * 10 ** 4) / 64, 1e-6));
  assert.ok(tube.ok);
  assert.ok(near(tube.I / rod.I, 7, 1e-6), '20 mm tube of the same area: I is 7 times larger');
});

test('a drawer jams once 2·μ·e/L reaches 1', () => {
  assert.equal(MD.drawer(1, 0.4, 0.5, 10).jam, false); // J = 0.4
  assert.equal(MD.drawer(1, 1, 0.5, 10).jam, true); // J = 1
  assert.ok(near(MD.drawer(2, 0, 0.3, 100).P, 30), 'a centred push only has to beat μ·W');
});
