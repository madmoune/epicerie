import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  getDocs,
  collection,
  serverTimestamp,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
if (!process.env.FIRESTORE_EMULATOR_HOST)
  throw Error("Utiliser firebase emulators:exec");
const env = await initializeTestEnvironment({
  projectId: "demo-panier",
  firestore: { rules: readFileSync("firestore.rules", "utf8") },
});
try {
  const user = (id) =>
    env
      .authenticatedContext(id, {
        email_verified: true,
        firebase: { sign_in_provider: "google.com", identities: {} },
      })
      .firestore();
  const path = "users/alice/recipes";
  const recipe = (db) => doc(db, path, "soupe");
  const alice = user("alice");
  const ref = recipe(alice);
  const fields = {
    title: "Soupe",
    time: "15",
    servings: "2",
    ingredients: "Courge",
    steps: "Cuire",
    updated: serverTimestamp(),
  };
  await assertSucceeds(setDoc(ref, fields));
  await assertSucceeds(getDocs(collection(alice, path)));
  await assertSucceeds(setDoc(ref, { ...fields, title: "Potage" }));
  await assertFails(setDoc(ref, { ...fields, extra: true }));
  for (const db of [user("bob"), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(recipe(db)));
    await assertFails(getDocs(collection(db, path)));
    await assertFails(setDoc(recipe(db), fields));
    await assertFails(deleteDoc(recipe(db)));
  }
  await assertSucceeds(deleteDoc(ref));
  console.log("Confidentialité et opérations de recettes validées");
} finally {
  await env.cleanup();
}
