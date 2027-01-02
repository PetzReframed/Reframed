// Tests for Horsez (.horse) behavior goals, herbivore diet, exclusions, Affinity buddy goal, and Behavior Options tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HORSE_EXCLUDED_GOAL_IDS,
  HORSE_GOALS,
  HORSE_GOAL_IDS,
  chooseHorseGoal,
  horseCareReaction,
  horseFoodPreference,
  horseRejectsGoal,
} from '../../web/petz/native-horse-behavior.js';
import {
  NATIVE_AFFINITY_GOALS,
  NATIVE_BEHAVIOR_SPECIES,
  nativeAffinityGoal,
  nativeBehaviorGoals,
  nativeBehaviorSpecies,
  nativeBehaviorVeto,
  normalizeNativeBehaviorOff,
} from '../../web/petz/native-behavior-options.js';

test('horse behavior excludes non-equine cat and dog goals and keeps horse goals in Behavior Options', () => {
  assert.ok(NATIVE_BEHAVIOR_SPECIES.includes('horsez'));
  const horseTabIds = new Set(nativeBehaviorGoals('horsez').map(g => g.id));
  for (const excluded of HORSE_EXCLUDED_GOAL_IDS) {
    assert.equal(horseRejectsGoal(excluded), true, `reject ${excluded}`);
    assert.equal(horseTabIds.has(excluded), false, `tab excludes ${excluded}`);
  }
  for (const g of HORSE_GOALS) {
    assert.equal(horseTabIds.has(g.id), true, `tab includes ${g.name}`);
    assert.equal(nativeBehaviorGoals('catz').some(row => row.id === g.id), false);
    assert.equal(nativeBehaviorGoals('dogz').some(row => row.id === g.id), false);
  }
  const buddy = nativeAffinityGoal('horsez');
  assert.equal(buddy.id, 0x7105);
  assert.equal(buddy.name, 'groomWithersWithBuddy');
  assert.ok(NATIVE_AFFINITY_GOALS.some(g => g.id === 0x7105));
});

test('nativeBehaviorSpecies identifies horses and normalizes horse goal vetoes', () => {
  assert.equal(nativeBehaviorSpecies({ execution: { field0: { address: 0x5b88c0, animal: 'horse' } } }), 'horsez');
  const normalized = normalizeNativeBehaviorOff({ horsez: [HORSE_GOAL_IDS.graze, 20042, 20045, HORSE_GOAL_IDS.equineRoll] });
  assert.deepEqual(normalized.horsez, [HORSE_GOAL_IDS.graze, HORSE_GOAL_IDS.equineRoll]);
  const veto = nativeBehaviorVeto({ horsez: [HORSE_GOAL_IDS.pawGround] });
  assert.equal(veto.horsez.has(HORSE_GOAL_IDS.pawGround), true);
  assert.equal(veto.catz, null);
});

test('herbivore diet prefers forage and produce while rejecting meat, fish, and mice', () => {
  assert.ok(horseFoodPreference('Alfalfa Hay') >= 90);
  assert.ok(horseFoodPreference('Fresh Carrot') >= 90);
  assert.ok(horseFoodPreference('Crisp Apple') >= 90);
  assert.ok(horseFoodPreference('Water Bowl') >= 80);
  assert.equal(horseFoodPreference('Beef Bone'), 0);
  assert.equal(horseFoodPreference('Salmon Fish'), 0);
  assert.equal(horseFoodPreference('Cheese Mouse'), 0);
});

test('goal selection and care reactions return valid equine clips and sounds', () => {
  const hungry = chooseHorseGoal({ hunger: 15, energy: 60, boredom: 20 });
  assert.equal(hungry.id, HORSE_GOAL_IDS.graze);

  const energetic = chooseHorseGoal({ hunger: 90, energy: 85, boredom: 70 });
  assert.equal(energetic.id, HORSE_GOAL_IDS.canterAndBuck);

  const friendly = chooseHorseGoal({ hunger: 90, energy: 40, boredom: 10, buddyNearby: true });
  assert.equal(friendly.id, HORSE_GOAL_IDS.groomWithersWithBuddy);

  assert.equal(horseCareReaction('brush').sound, 'HS_NICKER01');
  assert.equal(horseCareReaction('spray').sound, 'HS_SNORT01');
  assert.equal(horseCareReaction('apple').sound, 'HS_CHEW01');
});
