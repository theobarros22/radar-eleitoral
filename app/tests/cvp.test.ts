import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCvpSimulation, projectCvpScenario } from "../src/lib/cvp";

test("projectCvpScenario returns ordered projections across hypotheses", () => {
  const conservative = projectCvpScenario(10000, "conservador");
  const central = projectCvpScenario(10000, "central");
  const optimistic = projectCvpScenario(10000, "otimista");

  assert.ok(conservative.cvp > central.cvp);
  assert.ok(central.cvp > optimistic.cvp);
  assert.ok(optimistic.support > central.support);
  assert.ok(central.support > conservative.support);
});

test("buildCvpSimulation allocates the full budget and keeps the score ordering", () => {
  const simulation = buildCvpSimulation({
    budget: 30000,
    territories: [
      { id: "1", name: "Centro", municipalityCode: 3302403, state: "RJ", ioc: 92, voters: 18000 },
      { id: "2", name: "Zona Norte", municipalityCode: 3301009, state: "RJ", ioc: 70, voters: 12000 },
      { id: "3", name: "Baixada", municipalityCode: 3304557, state: "RJ", ioc: 54, voters: 9000 },
    ],
  });

  const totalAllocated = simulation.territories.reduce((sum, territory) => sum + territory.allocatedBudget, 0);
  assert.equal(Math.round(totalAllocated), 30000);

  const [first] = simulation.territories;
  const last = simulation.territories[simulation.territories.length - 1];
  assert.ok(first.weight > last.weight);
  assert.ok(first.central.support > last.central.support);
});

test("buildCvpSimulation returns empty projections when budget is zero", () => {
  const simulation = buildCvpSimulation({
    budget: 0,
    territories: [{ id: "1", name: "Centro", municipalityCode: 3302403, state: "RJ", ioc: 92, voters: 18000 }],
  });

  assert.equal(simulation.central.support, 0);
  assert.equal(simulation.territories[0].allocatedBudget, 0);
});
