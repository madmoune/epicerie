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
  await assertSucceeds(setDoc(ref, { ...fields, tags: ["Soupe", "Rapide"] }));
  await assertFails(setDoc(ref, { ...fields, tags: "Soupe" }));
  await assertFails(setDoc(ref, { ...fields, tags: Array(31).fill("Soupe") }));
  await assertSucceeds(getDocs(collection(alice, path)));
  await assertSucceeds(setDoc(ref, { ...fields, title: "Potage" }));
  await assertSucceeds(
    setDoc(ref, {
      ...fields,
      rows: [
        {
          id: "1",
          quantity: "1",
          name: "Courge",
          link: { title: "Courge", store: "IGA" },
        },
      ],
    }),
  );
  await assertFails(setDoc(ref, { ...fields, rows: "invalide" }));
  await assertFails(setDoc(ref, { ...fields, extra: true }));
  const profile = (db) => doc(db, "users/alice");
  const preferences = { postal: "H2X1Y4", stores: ["IGA", "Maxi"] };
  await assertSucceeds(setDoc(profile(alice), preferences));
  await assertSucceeds(getDoc(profile(alice)));
  await assertSucceeds(setDoc(profile(alice), { postal: "G1R4P5" }));
  await assertFails(setDoc(profile(alice), { postal: "A1A1A1" }));
  await assertFails(setDoc(profile(alice), { ...preferences, extra: true }));
  await assertFails(
    setDoc(profile(alice), { postal: "H2X1Y4", stores: "IGA" }),
  );
  const item = (db) => doc(db, "users/alice/shopping/bananes");
  const entry = {
    title: "Bananes",
    quantity: 6,
    checked: false,
    store: "",
    price: null,
    created: Date.now(),
  };
  await assertSucceeds(setDoc(item(alice), entry));
  await assertSucceeds(setDoc(item(alice), { ...entry, foodId: "vegetable" }));
  await assertFails(setDoc(item(alice), { ...entry, foodId: 42 }));
  await assertFails(setDoc(item(alice), { ...entry, foodId: "a/b" }));
  await assertSucceeds(
    setDoc(item(alice), { ...entry, note: "500 g de saumon" }),
  );
  await assertFails(setDoc(item(alice), { ...entry, note: 4 }));
  await assertSucceeds(
    setDoc(item(alice), {
      ...entry,
      productId: "abc",
      searchTerm: "lait",
      flyerId: "1234",
    }),
  );
  await assertFails(setDoc(item(alice), { ...entry, productId: 42 }));
  await assertSucceeds(getDocs(collection(alice, "users/alice/shopping")));
  await assertSucceeds(setDoc(item(alice), { ...entry, checked: true }));
  await assertFails(setDoc(item(alice), { ...entry, quantity: 0 }));
  const shared = (db) => doc(db, "sharedLists", "family-list");
  const sharedItem = (db) => doc(db, "sharedLists/family-list/items/bananes");
  await assertSucceeds(
    setDoc(shared(alice), {
      ownerUid: "alice",
      title: "Ma liste d’épicerie",
      active: true,
      created: serverTimestamp(),
    }),
  );
  const guest = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(shared(guest)));
  await assertSucceeds(setDoc(sharedItem(guest), entry));
  await assertSucceeds(setDoc(sharedItem(guest), { ...entry, checked: true }));
  await assertSucceeds(getDocs(collection(guest, "sharedLists/family-list/items")));
  await assertFails(
    setDoc(doc(guest, "sharedLists/other-list/items/bananes"), entry),
  );
  const food = (db) => doc(db, "users/alice/foods/vegetable");
  const vegetable = {
    name: "Chou-fleur",
    products: [],
    updated: serverTimestamp(),
  };
  await assertSucceeds(setDoc(food(alice), vegetable));
  const carrot = doc(alice, "users/alice/foods/carrot");
  const variety = { ...vegetable, name: "Carotte", parentId: "vegetable" };
  await assertSucceeds(setDoc(carrot, variety));
  for (const parentId of ["carrot", "missing", 1, "a/b"]) {
    await assertFails(setDoc(carrot, { ...variety, parentId }));
  }
  await assertFails(
    setDoc(doc(alice, "users/alice/foods/baby"), {
      ...variety,
      parentId: "carrot",
    }),
  );
  await assertSucceeds(setDoc(carrot, { ...vegetable, name: "Carotte" }));
  await assertSucceeds(deleteDoc(carrot));
  await assertSucceeds(
    setDoc(food(alice), {
      ...vegetable,
      products: [{ store: "IGA" }, { store: "Maxi" }],
    }),
  );
  await assertSucceeds(getDocs(collection(alice, "users/alice/foods")));
  await assertFails(setDoc(food(alice), { ...vegetable, name: "" }));
  for (const db of [user("bob"), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(food(db)));
    await assertFails(setDoc(food(db), vegetable));
    await assertFails(deleteDoc(food(db)));
    await assertFails(getDoc(recipe(db)));
    await assertFails(getDocs(collection(db, path)));
    await assertFails(setDoc(recipe(db), fields));
    await assertFails(deleteDoc(recipe(db)));
    await assertFails(getDoc(profile(db)));
    await assertFails(setDoc(profile(db), preferences));
    await assertFails(deleteDoc(profile(db)));
    await assertFails(getDoc(item(db)));
    await assertFails(setDoc(item(db), entry));
    await assertFails(deleteDoc(item(db)));
  }
  await assertSucceeds(deleteDoc(ref));
  await assertSucceeds(deleteDoc(food(alice)));
  await assertSucceeds(deleteDoc(item(alice)));
  console.log("Confidentialité et opérations de recettes validées");
} finally {
  await env.cleanup();
}
