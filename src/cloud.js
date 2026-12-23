import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  query,
  orderBy,
  setDoc,
  deleteDoc,
  serverTimestamp,
  runTransaction,
} from "firebase/firestore";
import config from "./firebase.json";
import { ingredientRows } from "./ingredients";
const app = initializeApp(config);
export const auth = getAuth(app);
const db = getFirestore(app);
export const login = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logout = () => signOut(auth);
const profile = (uid) => doc(db, "users", uid);
export const watchProfile = (uid, update, fail) =>
  onSnapshot(
    profile(uid),
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites)
        update(snap.exists() ? snap.data() : null);
    },
    fail,
  );
export const saveProfile = (uid, fields) =>
  setDoc(profile(uid), fields, { merge: true });
const recipes = (uid) => collection(db, "users", uid, "recipes");
export const watch = (uid, update, fail) =>
  onSnapshot(
    query(recipes(uid), orderBy("updated", "desc")),
    (snap) => update(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
    fail,
  );
export const save = (uid, id, fields) =>
  setDoc(id ? doc(recipes(uid), id) : doc(recipes(uid)), {
    ...fields,
    updated: serverTimestamp(),
  });
export const linkIngredient = (uid, id, row, foodId) =>
  runTransaction(db, async (tx) => {
    const ref = doc(recipes(uid), id);
    const current = (await tx.get(ref)).data();
    if (!current) throw Error("Recette introuvable");
    const rows = ingredientRows(current);
    const index = rows.findIndex(
      (r) =>
        r.id === row.id && r.name === row.name && r.quantity === row.quantity,
    );
    if (index < 0) throw Error("Ingrédient modifié");
    rows[index] = { ...rows[index], link: foodId ? { foodId } : null };
    tx.update(ref, { rows, updated: serverTimestamp() });
  });
export const remove = (uid, id) => deleteDoc(doc(recipes(uid), id));
const shopping = (uid) => collection(db, "users", uid, "shopping");
export const watchList = (uid, update, fail) =>
  onSnapshot(
    shopping(uid),
    (snap) => update(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
    fail,
  );
export const writeItem = (uid, { id, ...fields }) =>
  setDoc(doc(shopping(uid), id), fields);
export const deleteItem = (uid, id) => deleteDoc(doc(shopping(uid), id));

const foods = (uid) => collection(db, "users", uid, "foods");
export const watchFoods = (uid, update, fail) =>
  onSnapshot(
    foods(uid),
    (snap) =>
      update(
        snap.docs
          .map((d) => ({ ...d.data(), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name, "fr")),
      ),
    fail,
  );
export async function saveFood(uid, id, name, products, parentId) {
  const ref = id ? doc(foods(uid), id) : doc(foods(uid));
  await setDoc(ref, {
    name,
    products,
    ...(parentId && { parentId }),
    updated: serverTimestamp(),
  });
  return ref.id;
}
export const deleteFood = (uid, id) => deleteDoc(doc(foods(uid), id));
