type BackHandler = () => boolean;

const stack: Array<{ id: string; handler: BackHandler }> = [];
let initialized = false;

export function pushBackHandler(id: string, handler: BackHandler): () => void {
  const existingIdx = stack.findIndex((item) => item.id === id);
  if (existingIdx >= 0) {
    stack.splice(existingIdx, 1);
  }
  stack.push({ id, handler });

  if (typeof window !== "undefined") {
    if (!initialized) {
      initialized = true;
      window.addEventListener("popstate", () => {
        for (let i = stack.length - 1; i >= 0; i -= 1) {
          const handled = stack[i].handler();
          if (handled) {
            window.history.pushState({ weehoursGuard: true }, "");
            return;
          }
        }
      });
    }
    window.history.pushState({ weehoursGuard: true, id }, "");
  }

  return () => {
    const idx = stack.findIndex((item) => item.id === id);
    if (idx >= 0) stack.splice(idx, 1);
  };
}
