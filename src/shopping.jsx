import React, { useEffect, useState } from "react";
import {
  Plus,
  Minus,
  Trash2,
  Check,
  ShoppingBasket,
  Search,
} from "lucide-react";
import { watchList, writeItem, deleteItem } from "./cloud";
import { normalize } from "./deals";

const key = "panierFrais.guestList";
function guestList() {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}
const label = (p) =>
  [p.title, p.unit].filter(Boolean).join(" · ").slice(0, 500);
const matches = (item, p) =>
  normalize(item.title) === normalize(label(p)) &&
  item.store === (p.store || "");
export function useShopping(uid, fail) {
  const [guest, setGuest] = useState(guestList);
  const [account, setAccount] = useState(null);
  const items = uid ? (account?.uid === uid ? account.items : []) : guest;
  const ready = !uid || account?.uid === uid;
  const report = () =>
    fail(
      "Impossible de sauvegarder la liste. Vérifiez votre connexion ou le stockage du navigateur.",
    );
  useEffect(() => {
    setAccount(null);
    if (uid)
      return watchList(
        uid,
        (items) => setAccount({ uid, items }),
        () => fail("Impossible de charger la liste de ce compte."),
      );
  }, [uid]);
  function update(item, remove = false) {
    if (!ready) return false;
    fail("");
    if (uid) {
      (remove ? deleteItem(uid, item.id) : writeItem(uid, item)).catch(report);
    } else {
      const next = items.filter((i) => i.id !== item.id);
      if (!remove) next.push(item);
      try {
        localStorage.setItem(key, JSON.stringify(next));
        setGuest(next);
      } catch {
        report();
        return false;
      }
    }
    return true;
  }
  function add(p, quantity = 1) {
    const old = items.find((i) => matches(i, p));
    return update({
      id: old?.id || crypto.randomUUID(),
      title: label(p),
      ...(p.note ? { note: p.note.slice(0, 600) } : {}),
      store: p.store || "",
      price: p.price ?? null,
      quantity: Math.min(
        999,
        quantity + (old && !old.checked ? old.quantity : 0),
      ),
      created: Date.now(),
      checked: false,
    });
  }
  const toImport =
    uid && ready
      ? guest.filter(
          (g) =>
            !g.checked && !items.some((i) => i.id === g.id || matches(i, g)),
        )
      : [];
  return {
    toImport,
    items,
    ready,
    add,
    update,
    has: (p) => items.some((i) => !i.checked && matches(i, p)),
    uid,
  };
}

export function AddButton({ shopping, product, open }) {
  const added = shopping.has(product);
  return (
    <button
      className="add-list"
      disabled={!shopping.ready}
      onClick={() => (added ? open() : shopping.add(product))}
    >
      {added ? (
        <>
          <Check />
          Dans ma liste
        </>
      ) : (
        <>
          <Plus />
          Ajouter à la liste
        </>
      )}
    </button>
  );
}
export function ShoppingList({ shopping, find }) {
  const { items, add, update, ready, uid } = shopping;
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const remaining = items.filter((i) => !i.checked).length;
  return (
    <section className="shopping">
      <h1>Ma liste d’épicerie</h1>
      <p>
        {uid
          ? "Liste privée synchronisée avec ton compte Google."
          : "Liste enregistrée dans ce navigateur. Chaque compte Google a sa propre liste."}
      </p>
      {shopping.toImport.length > 0 && (
        <button onClick={() => shopping.toImport.forEach((i) => update(i))}>
          <Plus />
          Copier les articles de ce navigateur ({shopping.toImport.length})
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && add({ title: name.trim() }, Number(qty))) {
            setName("");
            setQty("1");
            e.currentTarget.elements.article.focus();
          }
        }}
      >
        <label>
          Article
          <input
            name="article"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={250}
            placeholder="Ex. bananes, café moulu…"
          />
        </label>
        <label>
          Qté
          <input
            type="number"
            min="1"
            max="999"
            required
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <button className="primary" disabled={!ready || !name.trim()}>
          <Plus />
          Ajouter
        </button>
      </form>
      <div className="toolbar">
        <h2>
          À acheter <sup>{remaining}</sup>
        </h2>
        <button onClick={find}>
          <Search />
          Chercher un produit
        </button>
      </div>
      {!ready ? (
        <p>Chargement de la liste…</p>
      ) : !items.length ? (
        <div className="empty">
          <ShoppingBasket />
          <p>
            Écris un article ci-dessus ou ajoute un produit depuis les
            résultats.
          </p>
        </div>
      ) : null}
      {[false, true].map((done) => (
        <React.Fragment key={String(done)}>
          {done && items.length > remaining && (
            <h2>
              Achetés <sup>{items.length - remaining}</sup>
            </h2>
          )}
          {items
            .filter((i) => i.checked === done)
            .sort((a, b) => b.created - a.created)
            .map((i) => (
              <div className="shopping-row" key={i.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={i.checked}
                    onChange={() => update({ ...i, checked: !done })}
                  />
                  <span>
                    {i.title}
                    {i.note && <small>Recette · {i.note}</small>}
                    {i.price == null && i.store && <small>{i.store}</small>}
                    {i.price != null && (
                      <small>
                        {i.store} · {i.price.toFixed(2).replace(".", ",")} $ à
                        l’ajout
                      </small>
                    )}
                  </span>
                </label>
                <div className="counter">
                  <button
                    aria-label={"Diminuer la quantité de " + i.title}
                    disabled={i.quantity <= 1}
                    onClick={() => update({ ...i, quantity: i.quantity - 1 })}
                  >
                    <Minus />
                  </button>
                  {i.quantity}
                  <button
                    aria-label={"Augmenter la quantité de " + i.title}
                    disabled={i.quantity >= 999}
                    onClick={() => update({ ...i, quantity: i.quantity + 1 })}
                  >
                    <Plus />
                  </button>
                </div>
                <button
                  aria-label={"Retirer " + i.title}
                  onClick={() => update(i, true)}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
        </React.Fragment>
      ))}
    </section>
  );
}
