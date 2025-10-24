import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Card, evaluateEquation, markdownToHtml, tokenizeEquation } from "../src/core";
import MasonryDynamic from "../src/MasonryDynamic";

vi.mock("masonry-layout", () => ({
  default: class MockMasonry {
    reloadItems() {}
    layout() {}
    destroy() {}
  },
}));

describe("tokenizeEquation", () => {
  it("ignores plus signs within quotes and parentheses", () => {
    const expr = 'card 1 + "A + B" + html(https://example.com/?q=a+b) + md(https://example.com/path?a=b+c)';
    const tokens = tokenizeEquation(expr);
    expect(tokens).toEqual([
      "card 1",
      '"A + B"',
      "html(https://example.com/?q=a+b)",
      "md(https://example.com/path?a=b+c)",
    ]);
  });
});

describe("evaluateEquation", () => {
  it("combines card snapshots and remote content", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch" as any).mockImplementation(async (url: RequestInfo) => {
      const urlStr = String(url);
      if (urlStr.includes("html")) {
        return {
          text: async () => "```html\n<div class=\"remote-html\"></div>\n```",
        } as Response;
      }
      return {
        text: async () => "# Title from markdown\n\n```html\n<div class=\"demo\"></div>\n```",
      } as Response;
    });

    const cards: Card[] = [
      { id: 1, title: "Negotiation Map", w: 2, h: 2, mode: "sketch" },
    ];

    const html = await evaluateEquation('card 1 + html(https://example.com/html) + md(https://example.com/md)', cards);
    expect(html).toContain("Negotiation Map");
    expect(html).toContain('<div class="remote-html"></div>');
    expect(html).toContain("<h1>Title from markdown</h1>");
    expect(html).toContain('<div class="demo"></div>');

    fetchMock.mockRestore();
  });
});

describe("markdownToHtml", () => {
  it("renders fenced code blocks with language hint", () => {
    const result = markdownToHtml("Intro\n\n```html\n<div>Test</div>\n```\n\n```js\nconsole.log(1);\n```");
    expect(result).toContain("<p>Intro</p>");
    expect(result).toContain("<div>Test</div>");
    expect(result).toContain('<pre><code class="lang-js">console.log(1);</code></pre>');
  });
});
describe("MasonryDynamic console", () => {
  it("flags commands referencing missing cards", async () => {
    render(<MasonryDynamic />);
    const input = screen.getByPlaceholderText(/Type a command/i);
    const user = userEvent.setup();

    await user.type(input, "make card 999 1x1");
    await user.keyboard("{Enter}");

    expect(await screen.findByText("Card 999 not found")).toBeInTheDocument();
  });

  it("accepts change commands for existing cards", async () => {
    render(<MasonryDynamic />);
    const input = screen.getByPlaceholderText(/Type a command/i);
    const user = userEvent.setup();

    await user.clear(input);
    await user.type(input, 'change card 1 to "Hello"');
    await user.keyboard("{Enter}");

    expect(await screen.findByText("Card 1 content updated")).toBeInTheDocument();
  });
});
