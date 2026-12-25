import type { BottomNavigationKey } from "./bottom-navigation-items.ts";

const feedbackTimeoutMs = 1000;

export type BottomBarSelection = {
  readonly id: number;
  readonly item: BottomNavigationKey;
};

export function createBottomBarFeedback(rollback: (id: number) => void) {
  const dispatched = new Map<number, BottomNavigationKey>();
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function reset() {
    dispatched.clear();
    clearTimeout(timeout);
    timeout = undefined;
  }

  return {
    dispatch(selection: BottomBarSelection, navigate: () => boolean) {
      const { id, item } = selection;
      dispatched.set(id, item);
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        reset();
        rollback(id);
      }, feedbackTimeoutMs);
      try {
        if (navigate()) return;
      } catch (error) {
        reset();
        rollback(id);
        throw error;
      }
      reset();
      rollback(id);
    },

    confirm(item: BottomNavigationKey | null, pending: BottomBarSelection | null) {
      if (pending && pending.item !== item) {
        for (const [id, destination] of dispatched) {
          if (id >= pending.id) break;
          dispatched.delete(id);
          // An older dispatch can publish its route during the newer tap's frame.
          if (destination === item) return false;
        }
      }
      reset();
      return true;
    },

    reset,
  };
}
