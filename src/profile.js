// Firestore stops a listener after a terminal error. Recreate it only for
// the same session and cancel pending retries on sign-out or account change.
export function subscribeProfile(
  user,
  listen,
  update,
  failed,
  delays = [500, 2000],
) {
  let active = true;
  let stop;
  let timer;
  let attempts = 0;
  function recover(error) {
    if (!active) return;
    if (attempts >= delays.length) {
      failed(error?.code || "unknown");
      return;
    }
    const refresh =
      error?.code === "permission-denied" || error?.code === "unauthenticated";
    timer = setTimeout(() => start(refresh), delays[attempts++]);
  }
  async function start(forceRefresh) {
    try {
      await user.getIdToken(forceRefresh);
      if (!active) return;
      stop = listen(
        user.uid,
        (profile) => {
          if (!active) return;
          attempts = 0;
          update(profile);
        },
        recover,
      );
    } catch (error) {
      recover(error);
    }
  }
  start(false);
  return () => {
    active = false;
    clearTimeout(timer);
    stop?.();
  };
}
