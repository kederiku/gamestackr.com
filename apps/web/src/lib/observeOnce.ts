/** Un observateur partagé par marge. Libérer chaque cible dès sa première
 * intersection ou son retrait, y compris si une notification est en attente. */
export function createOneShotObserver(
  options?: IntersectionObserverInit & { scrollMargin?: string },
) {
  const callbacks = new WeakMap<Element, () => void>();
  let observer: IntersectionObserver | undefined;
  function forget(target: Element) {
    callbacks.delete(target);
    observer?.unobserve(target);
  }
  return (target: Element, run: () => void) => {
    if (typeof IntersectionObserver === "undefined") return run();
    observer ??= new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        const callback = callbacks.get(target);
        forget(target);
        callback?.();
      }
    }, options);
    callbacks.set(target, run);
    observer.observe(target);
    return () => forget(target);
  };
}
