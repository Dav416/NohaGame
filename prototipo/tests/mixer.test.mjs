import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS, MAX, Mixer } from '../src/mixer.js';

const names = GROUPS.flatMap((g) => g.sounds.map(([name]) => name));

test('there is a section for the dog and one for what surrounds her, with no sound twice', () => {
  assert.equal(GROUPS.length, 2);
  assert.equal(new Set(names).size, names.length);
});

test('untouched, every sound plays exactly as it was mixed', () => {
  const mixer = new Mixer();
  for (const name of names) { assert.equal(mixer.gain(name), 1); assert.equal(mixer.volume(name), 100); }
});

test('the volume reaches zero, always grows and stops at its limits', () => {
  const mixer = new Mixer(); let last = -1;
  for (let v = 0; v <= MAX; v += 10) { mixer.set('wind', v); assert.ok(mixer.gain('wind') > last); last = mixer.gain('wind'); if (!v) assert.equal(last, 0); }
  mixer.set('wind', 9999); assert.equal(mixer.volume('wind'), MAX);
  mixer.set('wind', -5); assert.equal(mixer.volume('wind'), 0);
});

test('silencing a sound keeps its volume for later, and only touches that sound', () => {
  const mixer = new Mixer(); mixer.set('barks', 60); mixer.mute('barks', true);
  assert.equal(mixer.gain('barks'), 0); assert.equal(mixer.volume('barks'), 60); assert.equal(mixer.gain('paws'), 1);
  mixer.mute('barks', false); assert.ok(mixer.gain('barks') > 0);
});

test('moving the volume of a silenced sound brings it back', () => {
  const mixer = new Mixer(); mixer.mute('music', true); mixer.set('music', 80);
  assert.equal(mixer.muted('music'), false);
});

test('it remembers everything, and the defaults leave nothing behind', () => {
  const mixer = new Mixer(); mixer.set('music', 130); mixer.mute('wind', true);
  const again = new Mixer(mixer.save());
  assert.equal(again.volume('music'), 130); assert.equal(again.muted('wind'), true);
  again.reset(); assert.equal(again.save(), new Mixer().save());
  for (const name of names) assert.equal(again.gain(name), 1);
});

test('broken or strange saved data is ignored', () => {
  for (const saved of ['', '{', 'null', '7', '[]', '{"music":"loud"}', '{"music":{"volume":null}}', '{"nothing":{"volume":5}}']) assert.equal(new Mixer(saved).gain('music'), 1, saved);
});
