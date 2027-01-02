// Horse-specific goals, plans, herbivore diet table, and care reactions (port addition).
// Loaded for Horsez (.horse) actors; leaves cat/dog/pig/bunny routines untouched.
import {isNativeHorseBreedTable} from './native-behavior-options.js';

export function isNativeHorseActor(actor) {
  if (isNativeHorseBreedTable(actor?.execution?.field0)) return true;
  const info = actor?.execution?.field4b64;
  return Boolean(info?.isHorse === true || info?.species === 3);
}

export const HORSE_GOAL_IDS = Object.freeze({
  graze: 20130,
  canterAndBuck: 20131,
  pawGround: 20132,
  equineRoll: 20133,
  groomWithersWithBuddy: 0x7105,
});

export const HORSE_EXCLUDED_GOAL_IDS = Object.freeze([
  20012, // catFight
  20018, // climbWall
  20034, // jumpToCeiling
  20042, // hairball
  20056, // lureMouse
  20085, // sharpenClawsOnSprite
  20087, // sinkDrink
  20010, // burySprite
  20023, // digUpSprite
  20047, // inBasket (small pet basket)
]);

// Herbivore diet preferences (slot +4dc): prefers forage, fruits, vegetables, and water;
// rejects meat, fish, and mice.
export const HORSE_DIET_PREFERENCES = Object.freeze({
  hay: 100,
  grass: 95,
  carrot: 95,
  apple: 92,
  greens: 85,
  sugarCube: 80,
  water: 90,
  meat: 0,
  bone: 0,
  fish: 0,
  mouse: 0,
  cheese: 0,
});

export function horseFoodPreference(foodName) {
  const key = String(foodName ?? '').toLowerCase();
  if (/hay|alfalfa|oats|grain/.test(key)) return HORSE_DIET_PREFERENCES.hay;
  if (/grass|clover|pasture/.test(key)) return HORSE_DIET_PREFERENCES.grass;
  if (/carrot/.test(key)) return HORSE_DIET_PREFERENCES.carrot;
  if (/apple/.test(key)) return HORSE_DIET_PREFERENCES.apple;
  if (/lettuce|green|celery|herb|plant|leaf/.test(key)) return HORSE_DIET_PREFERENCES.greens;
  if (/sugar|treat/.test(key)) return HORSE_DIET_PREFERENCES.sugarCube;
  if (/water|bowl|bucket|trough/.test(key)) return HORSE_DIET_PREFERENCES.water;
  if (/meat|beef|chicken|turkey|ham|bone|kibble/.test(key)) return HORSE_DIET_PREFERENCES.meat;
  if (/fish|tuna|salmon/.test(key)) return HORSE_DIET_PREFERENCES.fish;
  if (/mouse|mice/.test(key)) return HORSE_DIET_PREFERENCES.mouse;
  if (/cheese/.test(key)) return HORSE_DIET_PREFERENCES.cheese;
  return 20;
}

export function horseRejectsGoal(goalId) {
  return HORSE_EXCLUDED_GOAL_IDS.includes(goalId);
}

// Goal/Plan descriptors for equine behaviors (clip indices refer to HORSE.bhd).
export const HORSE_GOALS = Object.freeze([
  Object.freeze({
    id: HORSE_GOAL_IDS.graze,
    name: 'GoalGraze',
    plan: 'PlanGraze',
    clip: 10,
    minHunger: 20,
    baseWeight: 45,
    description: 'Lower head and graze steadily with chewing motion.',
  }),
  Object.freeze({
    id: HORSE_GOAL_IDS.canterAndBuck,
    name: 'GoalCanterAndBuck',
    plan: 'PlanGallopAround',
    clip: 3,
    playClip: 16,
    minEnergy: 45,
    baseWeight: 30,
    description: 'Burst into a spirited canter or gallop with occasional play-bucks.',
  }),
  Object.freeze({
    id: HORSE_GOAL_IDS.pawGround,
    name: 'GoalPawGround',
    plan: 'PlanPawGround',
    clip: 17,
    minEnergy: 20,
    baseWeight: 20,
    description: 'Paw the ground with a foreleg while anticipating food or play.',
  }),
  Object.freeze({
    id: HORSE_GOAL_IDS.equineRoll,
    name: 'GoalEquineRoll',
    plan: 'PlanEquineRoll',
    clip: 14,
    minEnergy: 30,
    baseWeight: 18,
    description: 'Roll side-to-side on the ground and shake off dust.',
  }),
]);

export function chooseHorseGoal({ hunger = 50, energy = 60, boredom = 40, buddyNearby = false } = {}) {
  const candidates = [];
  if (buddyNearby && energy >= 25) {
    candidates.push({ id: HORSE_GOAL_IDS.groomWithersWithBuddy, name: 'groomWithersWithBuddy', clip: 20, weight: 35 });
  }
  if (hunger <= 65) {
    candidates.push({ id: HORSE_GOAL_IDS.graze, name: 'GoalGraze', clip: 10, weight: 45 + Math.max(0, 50 - hunger) });
  }
  if (energy >= 45 && boredom >= 30) {
    candidates.push({ id: HORSE_GOAL_IDS.canterAndBuck, name: 'GoalCanterAndBuck', clip: 3, weight: 30 + Math.floor(boredom / 3) });
  }
  if (hunger <= 50 || boredom >= 55) {
    candidates.push({ id: HORSE_GOAL_IDS.pawGround, name: 'GoalPawGround', clip: 17, weight: 20 });
  }
  if (energy >= 30) {
    candidates.push({ id: HORSE_GOAL_IDS.equineRoll, name: 'GoalEquineRoll', clip: 14, weight: 18 });
  }
  if (!candidates.length) {
    return { id: 20045, name: 'GoalIdle', clip: 0, weight: 1 };
  }
  candidates.sort((a, b) => b.weight - a.weight || a.id - b.id);
  return candidates[0];
}

// Care reactions: grooming/brushing calms and builds affection; spray bottle causes head toss/snort.
export function horseCareReaction(kind) {
  switch (String(kind ?? '').toLowerCase()) {
    case 'brush':
    case 'groom':
      return { clip: 21, sound: 'HS_NICKER01', affectionDelta: 6, energyDelta: -2 };
    case 'pet':
    case 'pat':
      return { clip: 21, sound: 'HS_NICKER01', affectionDelta: 4, energyDelta: 0 };
    case 'spray':
      return { clip: 18, sound: 'HS_SNORT01', affectionDelta: -4, energyDelta: 5 };
    case 'apple':
    case 'carrot':
    case 'hay':
      return { clip: 10, sound: 'HS_CHEW01', affectionDelta: 5, hungerDelta: 25 };
    default:
      return { clip: 0, sound: null, affectionDelta: 0, energyDelta: 0 };
  }
}
