import { SimulationClock } from "/petz/simulation-clock.js";

export default async function runSimulationClockTests(test, equal, assert) {
  await test("simulation clock preserves bounded 1x deltas, including a zero timestamp", () => {
    const clock = new SimulationClock();
    equal([clock.paused, clock.speed], [false, 1]);
    equal(clock.advance(0), []);
    equal(clock.advance(20), [0.02]);
    equal(clock.advance(20), []);
    equal(clock.advance(5020), [0.05]);
    equal(clock.advance(5040), [0.02]);
  });
  for (const speed of [1, 2, 3]) await test(`simulation clock ${speed}x repeats the original step with exact elapsed time and cue order`, () => {
    const clock = new SimulationClock();
    clock.setSpeed(speed);
    clock.advance(0);
    let elapsed = 0, count = 0, nextCue = 1;
    const cues = [];
    for (let time = 20; time <= 1000; time += 20) {
      for (const dt of clock.advance(time)) {
        equal(dt, 0.02);
        elapsed += dt; count++;
        while (nextCue / 15 <= elapsed + 1e-12) cues.push(nextCue++);
      }
    }
    assert(Math.abs(elapsed - speed) < 1e-12, "Exact simulation/real-time ratio");
    equal(count, 50 * speed);
    equal(cues, Array.from({ length: 15 * speed }, (_, index) => index + 1));
    equal(clock.advance(9000), Array(speed).fill(0.05));
  });
  await test("simulation pause blocks ticks and discards resume backlog while retaining selected speed", () => {
    const clock = new SimulationClock();
    clock.advance(100); clock.setPaused(true);
    equal(clock.advance(5000), []);
    clock.setSpeed(3);
    equal(clock.advance(9000), []);
    clock.setPaused(false);
    equal(clock.advance(100000), []);
    equal(clock.advance(100020), [0.02, 0.02, 0.02]);
  });
  await test("simulation speed changes never retroactively scale the previous wall interval", () => {
    const clock = new SimulationClock();
    clock.advance(0); clock.setSpeed(2);
    equal(clock.advance(5000), []);
    equal(clock.advance(5020), [0.02, 0.02]);
    clock.setSpeed(1);
    equal(clock.advance(6000), []);
    equal(clock.advance(6020), [0.02]);
  });
  await test("simulation blocked frames consume wall time and visibility reset preserves manual pause", () => {
    const clock = new SimulationClock();
    clock.advance(0);
    equal(clock.advance(5000, false), []);
    equal(clock.advance(5020), [0.02]);
    clock.setPaused(true); clock.reset();
    equal(clock.advance(9000), []);
    equal(clock.paused, true);
    clock.setPaused(false); clock.reset();
    equal(clock.advance(999999), []);
  });
  await test("simulation rejects malformed controls and timestamps without changing its baseline", () => {
    const clock = new SimulationClock();
    const reject = operation => {
      let failure;
      try { operation(); } catch (cause) { failure = cause; }
      assert(failure instanceof Error && failure.message.startsWith("Simulation"), "Explicit clock error");
    };
    for (const value of [0, -1, 4, 1.5, "2", NaN, Infinity, null]) reject(() => clock.setSpeed(value));
    for (const value of [0, 1, "true", null]) reject(() => clock.setPaused(value));
    clock.advance(100);
    for (const value of [-1, 99, "101", NaN, Infinity, null]) reject(() => clock.advance(value));
    reject(() => clock.advance(200, "true"));
    equal(clock.advance(120), [0.02]);
    equal([clock.paused, clock.speed], [false, 1]);
  });
}
