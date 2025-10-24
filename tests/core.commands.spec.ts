import { describe, expect, it } from "vitest";
import { runCommand } from "../src/core/commands";
import { buildInitialCards } from "../src/core/store";

describe("runCommand", () => {
  it("rejects unknown cards", async () => {
    const result = await runCommand({
      command: "make card 999 1x1",
      cards: buildInitialCards(),
    });
    expect(result.ok).toBe(false);
    expect(result.msg).toContain("Card 999 not found");
  });

  it("updates size and returns new cards", async () => {
    const cards = buildInitialCards();
    const result = await runCommand({
      command: "make card 1 3x4",
      cards,
    });
    expect(result.ok).toBe(true);
    expect(result.cards?.[0].w).toBe(3);
    expect(result.cards?.[0].h).toBe(4);
  });
});
