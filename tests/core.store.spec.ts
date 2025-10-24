import { describe, expect, it } from "vitest";
import { BoardStore, buildInitialCards } from "../src/core";

describe("BoardStore", () => {
  it("creates, updates, and deletes cards", () => {
    const store = new BoardStore(buildInitialCards());
    const created = store.create({ title: "New Card", summary: "summary" });
    expect(created.id).toBeGreaterThan(0);
    expect(store.snapshot()).toHaveLength(buildInitialCards().length + 1);

    const updated = store.update(created.id, { w: 3, summary: "updated" });
    expect(updated).not.toBeNull();
    expect(updated?.w).toBe(3);

    const deleted = store.delete(created.id);
    expect(deleted).toBe(true);
    expect(store.get(created.id)).toBeNull();
  });

  it("moves and swaps cards", () => {
    const store = new BoardStore(buildInitialCards());
    const [first, second] = store.snapshot();
    const firstInitial = first.order ?? 0;
    const secondInitial = second.order ?? 0;

    store.move(first.id, 3);
    const firstOrderAfterMove = store.get(first.id)?.order ?? 0;
    const secondOrderAfterMove = store.get(second.id)?.order ?? 0;
    expect(firstOrderAfterMove).toBe(3);

    store.swap(first.id, second.id);
    expect(store.get(first.id)?.order).toBe(secondOrderAfterMove);
    expect(store.get(second.id)?.order).toBe(firstOrderAfterMove);
  });
});
