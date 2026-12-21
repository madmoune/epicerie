import { test } from "node:test";
import assert from "node:assert/strict";
import { subscribeProfile } from "../src/profile.js";

test("renouvelle la session après un refus temporaire et récupère les préférences", async () => {
  const calls = [];
  const user = {
    uid: "alice",
    getIdToken: async (force) => {
      calls.push(force);
    },
  };
  const profile = { postal: "G1R4P5", stores: ["Maxi"] };
  const result = await new Promise((resolve, reject) => {
    subscribeProfile(
      user,
      (uid, update, fail) => {
        if (uid !== "alice") return reject(Error("Compte inattendu"));
        if (calls.length === 1) fail({ code: "permission-denied" });
        else update(profile);
      },
      resolve,
      reject,
      [0],
    );
  });
  assert.deepEqual(result, profile);
  assert.deepEqual(calls, [false, true]);
});
test("signale une erreur persistante sans boucle de reconnexion", async () => {
  let calls = 0;
  const code = await new Promise((resolve, reject) => {
    subscribeProfile(
      { uid: "alice", getIdToken: async () => {} },
      (_, update, fail) => {
        calls++;
        fail({ code: "unavailable" });
      },
      reject,
      resolve,
      [0, 0],
    );
  });
  assert.equal(code, "unavailable");
  assert.equal(calls, 3);
});
test("annule la lecture si la session change pendant la connexion", async () => {
  let active = false;
  const stop = subscribeProfile(
    { uid: "alice", getIdToken: async () => {} },
    () => {
      active = true;
    },
    assert.fail,
    assert.fail,
  );
  stop();
  await Promise.resolve();
  assert.equal(active, false);
});
