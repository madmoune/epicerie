import React, { useEffect, useEffectEvent, useRef, useState } from "react";
import { barcodeOffer } from "./epiceries";

function Camera({ read }) {
  const video = useRef(null);
  const detected = useEffectEvent(read);
  const [error, setError] = useState("");
  useEffect(() => {
    let stopped = false,
      stream,
      controls;
    function stop() {
      stopped = true;
      controls?.stop();
      stream?.getTracks().forEach((track) => track.stop());
    }
    async function start() {
      const { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } =
        await import("./scanner-reader");
      if (stopped) return;
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
      });
      if (stopped) return stop();
      const formats = ["EAN_13", "EAN_8", "UPC_A", "UPC_E"].map(
        (key) => BarcodeFormat[key],
      );
      const reader = new BrowserMultiFormatReader(
        new Map([[DecodeHintType.POSSIBLE_FORMATS, formats]]),
      );
      controls = await reader.decodeFromStream(
        stream,
        video.current,
        (result) => {
          if (!stopped && result) {
            stop();
            detected(result.getText());
          }
        },
      );
      if (stopped) controls.stop();
    }
    start().catch(() => {
      if (!stopped)
        setError(
          "Caméra indisponible. Autorise son accès ou saisis le code ci-dessous.",
        );
      stop();
    });
    return stop;
  }, []);
  return error ? (
    <p role="status">{error}</p>
  ) : (
    <>
      <video ref={video} muted playsInline aria-label="Aperçu de la caméra" />
      <p>Centre le code-barres dans le cadre, les chiffres en bas.</p>
    </>
  );
}

export function Scanner({ found }) {
  const [value, setValue] = useState("");
  const [code, read] = useState("");
  const [error, setError] = useState("");
  const lookup = useRef(null);
  useEffect(() => () => lookup.current?.abort(), []);
  async function search(input) {
    const controller = new AbortController();
    lookup.current = controller;
    setValue(input);
    setError("");
    read(input);
    try {
      const item = await barcodeOffer(input, controller.signal);
      if (controller.signal.aborted) return;
      if (item) found(item);
      else
        setError("Aucun produit alimentaire avec un prix récent pour ce code.");
    } catch {
      if (!controller.signal.aborted)
        setError("Recherche impossible. Vérifie ta connexion et réessaie.");
    }
  }
  const digits = value.replace(/[\s-]/g, "");
  const busy = !!code && !error;
  return (
    <div className="scanner">
      <h2>Scanner un code-barres</h2>
      {!code && <Camera read={search} />}
      {busy && <p role="status">Recherche du produit…</p>}
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && /^\d{8,14}$/.test(digits)) search(digits);
        }}
      >
        <label>
          Code-barres
          <input
            inputMode="numeric"
            placeholder="8 à 14 chiffres"
            value={value}
            disabled={busy}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <div className="row">
          <button
            className="primary"
            disabled={busy || !/^\d{8,14}$/.test(digits)}
          >
            Rechercher
          </button>
          {error && (
            <button
              type="button"
              onClick={() => {
                setError("");
                read("");
                setValue("");
              }}
            >
              Scanner à nouveau
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
