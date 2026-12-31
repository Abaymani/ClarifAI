import { act } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// jsdom has no IntersectionObserver. This one reports nothing until a test
// scrolls, and then that every observed block is in view.
class FakeObserver {
  static instances = new Set<FakeObserver>();
  static scrolled = false;
  elements = new Set<Element>();

  constructor(private callback: IntersectionObserverCallback) {
    FakeObserver.instances.add(this);
  }

  observe(element: Element) {
    this.elements.add(element);
    if (FakeObserver.scrolled) this.report(element);
  }

  unobserve(element: Element) {
    this.elements.delete(element);
  }

  disconnect() {
    this.elements.clear();
  }

  report(element: Element) {
    this.callback(
      [
        {
          target: element,
          isIntersecting: true,
          intersectionRatio: 1,
        } as unknown as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    );
  }
}

export function scrollToEverything() {
  FakeObserver.scrolled = true;
  act(() => {
    for (const observer of FakeObserver.instances) {
      for (const element of observer.elements) observer.report(element);
    }
  });
}

// Call once at the top of a test file that renders revealed blocks.
export function stubIntersectionObserver() {
  beforeEach(() => {
    FakeObserver.scrolled = false;
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
}
