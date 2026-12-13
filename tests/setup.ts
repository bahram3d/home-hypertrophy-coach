import "@testing-library/jest-dom/vitest";
import * as React from "react";
import { vi } from "vitest";

// Recharts needs a measurable container in jsdom; keep it inert for tests.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = window.ResizeObserver ?? (ResizeObserverStub as never);

vi.mock("framer-motion", async () => {
  const actual = await vi.importActual<typeof import("framer-motion")>("framer-motion");
  return {
    ...actual,
    motion: new Proxy(
      {},
      {
        get: (_target, key: string) =>
          React.forwardRef(function MotionStub(props: Record<string, unknown>, ref) {
            const { initial, animate, exit, transition, whileHover, whileTap, layout, ...rest } = props;
            void initial;
            void animate;
            void exit;
            void transition;
            void whileHover;
            void whileTap;
            void layout;
            return React.createElement(key, { ...rest, ref });
          }),
      },
    ),
  };
});
