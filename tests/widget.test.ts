import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

function loadWidget() {
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {
    url: "https://www.yogaloftohio.com/",
    runScripts: "dangerously",
    pretendToBeVisual: true
  });
  const script = readFileSync(path.join(process.cwd(), "public/yoga-loft-chatbot.js"), "utf8");
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes("/api/chatbot-event")) {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }

    return new Response(JSON.stringify({
      reply: "The most accurate class times are on our live schedule.",
      intent: "SCHEDULE",
      source: "rules",
      confidence: 0.9,
      cta: [{ label: "View Live Schedule", url: "https://www.yogaloftohio.com/schedule" }]
    }), { status: 200 });
  });

  Object.defineProperty(dom.window, "fetch", {
    value: fetchMock,
    writable: true
  });

  dom.window.eval(script);
  dom.window.document.dispatchEvent(new dom.window.Event("DOMContentLoaded"));

  return { dom, fetchMock };
}

describe("widget", () => {
  it("opens only when clicked", () => {
    const { dom } = loadWidget();
    const panel = dom.window.document.querySelector(".yl-chatbot__panel") as HTMLElement;
    const launcher = dom.window.document.querySelector(".yl-chatbot__launcher") as HTMLButtonElement;

    expect(panel.hidden).toBe(true);
    launcher.click();
    expect(panel.hidden).toBe(false);
  });

  it("sends quick replies and renders CTA buttons", async () => {
    const { dom, fetchMock } = loadWidget();
    const launcher = dom.window.document.querySelector(".yl-chatbot__launcher") as HTMLButtonElement;
    launcher.click();

    const quickReply = dom.window.document.querySelector(".yl-chatbot__quick-reply") as HTMLButtonElement;
    quickReply.click();

    await new Promise((resolve) => setTimeout(resolve, 25));

    expect(fetchMock).toHaveBeenCalled();
    const cta = dom.window.document.querySelector(".yl-chatbot__cta") as HTMLAnchorElement;
    expect(cta.textContent).toBe("View Live Schedule");
    expect(cta.getAttribute("target")).toBeNull();
  });

  it("opens Mindbody booking CTAs in a new tab", async () => {
    const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {
      url: "https://www.yogaloftohio.com/",
      runScripts: "dangerously",
      pretendToBeVisual: true
    });
    const script = readFileSync(path.join(process.cwd(), "public/yoga-loft-chatbot.js"), "utf8");
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/api/chatbot-event")) {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      return new Response(JSON.stringify({
        reply: "Here is a class.",
        intent: "SCHEDULE",
        source: "mindbody",
        confidence: 0.9,
        cta: [{
          label: "Sign Up: Tue 5:45 PM Barre Strength",
          url: "https://cart.mindbodyonline.com/sites/26017/cart/add_booking?item%5Bmbo_id%5D=35565"
        }]
      }), { status: 200 });
    });

    Object.defineProperty(dom.window, "fetch", {
      value: fetchMock,
      writable: true
    });

    dom.window.eval(script);
    dom.window.document.dispatchEvent(new dom.window.Event("DOMContentLoaded"));

    const launcher = dom.window.document.querySelector(".yl-chatbot__launcher") as HTMLButtonElement;
    launcher.click();

    const quickReply = dom.window.document.querySelector(".yl-chatbot__quick-reply") as HTMLButtonElement;
    quickReply.click();

    await new Promise((resolve) => setTimeout(resolve, 25));

    const cta = dom.window.document.querySelector(".yl-chatbot__cta") as HTMLAnchorElement;
    expect(cta.textContent).toBe("Sign Up: Tue 5:45 PM Barre Strength");
    expect(cta.getAttribute("target")).toBe("_blank");
    expect(cta.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("submits the text box when Enter is pressed", async () => {
    const { dom, fetchMock } = loadWidget();
    const launcher = dom.window.document.querySelector(".yl-chatbot__launcher") as HTMLButtonElement;
    launcher.click();

    const input = dom.window.document.querySelector(".yl-chatbot__input") as HTMLTextAreaElement;
    input.value = "Pricing";
    input.dispatchEvent(new dom.window.KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true
    }));

    await new Promise((resolve) => setTimeout(resolve, 25));

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/chatbot"),
      expect.objectContaining({
        method: "POST"
      })
    );
  });
});
