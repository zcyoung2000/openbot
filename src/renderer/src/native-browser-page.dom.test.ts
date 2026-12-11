import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { nativeBrowserPageToastOffset, reserveNativeBrowserPageInset } from "./native-browser-page";

describe("nativeBrowserPageToastOffset", () => {
  const releases: Array<() => void> = [];

  afterEach(() => {
    while (releases.length > 0) releases.pop()?.();
    flush();
  });

  it("offsets top-right notifications below the floating top controls", () => {
    expect(nativeBrowserPageToastOffset()).toEqual({ top: 76, right: 16 });
  });

  it("preserves top clearance when browser panel insets increase the right offset", () => {
    const reservation = reserveNativeBrowserPageInset();
    releases.push(reservation.release);
    reservation.update(420);
    flush();

    expect(nativeBrowserPageToastOffset()).toEqual({ top: 76, right: 436 });
  });
});
