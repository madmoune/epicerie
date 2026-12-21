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
} from "firebase/firestore";
import config from "./firebase.json";
const app = initializeApp(config);
export const auth = getAuth(app);
const db = getFirestore(app);
export const login = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logout = () => signOut(auth);
const profile = (uid) => doc(db, "users", uid);
export const watchProfile = (uid, update, fail) =>
  onSnapshot(
    profile(uid),
    (snap) => update(snap.exists() ? snap.data() : null),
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
