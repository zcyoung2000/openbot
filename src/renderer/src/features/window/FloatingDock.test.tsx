import { LOCAL_SERVER_ID, type ServerSummary } from "@openbot/contracts/ipc";
import {
  observeFloatingHeaderCenter,
  syncFloatingHeaderCenter,
} from "@openbot/ui/features/conversation/ConversationHeader";
import type { CreditsMenu } from "@openbot/ui/features/credits/credits-store";
import { ServerMenu } from "@openbot/ui/features/servers/ServerMenu";
import { PageDockFooter } from "@openbot/ui/features/window/PageRail";
import { TextProvider } from "@openbot/ui/text";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TestResizeObserver } from "../../setupTests";

const LOCAL_SERVER: ServerSummary = {
  notificationsMuted: false,
  notificationsMutedUntil: null,
  notificationLevel: "all",
  id: LOCAL_SERVER_ID,
  name: "OpenBot",
  kind: "local",
  state: "online",
  apiUrl: null,
  remoteDesktopAvailable: false,
  logoUrl: null,
  role: "owner",
  active: true,
};

function stubWidth(element: Element, width: number): void {
  Object.defineProperty(element, "clientWidth", { configurable: true, get: () => width });
  Object.defineProperty(element, "offsetWidth", { configurable: true, get: () => width });
}

function flushAnimationFrames(frames: number): void {
  vi.useFakeTimers();
  for (let index = 0; index < frames; index += 1) vi.advanceTimersByTime(20);
  vi.useRealTimers();
}

const BaseResizeObserver = globalThis.ResizeObserver;

afterEach(() => {
  globalThis.ResizeObserver = BaseResizeObserver;
  vi.useRealTimers();
});

describe("ServerMenu dock trigger", () => {
  it("hides the server name label in dock mode while keeping an accessible icon trigger", () => {
    render(() => (
      <TextProvider locale="en" formatLocale={undefined}>
        <ServerMenu
          dock
          servers={[LOCAL_SERVER]}
          serverName="OpenBot"
          view="menu"
          onViewChange={vi.fn()}
          onSelect={vi.fn()}
          onAdd={vi.fn()}
          onOpenSettings={vi.fn()}
          onLeave={vi.fn()}
        />
      </TextProvider>
    ));

    expect(screen.getByRole("button", { name: /OpenBot/ })).toBeInTheDocument();
    expect(screen.queryByText("OpenBot")).toBeNull();
  });

  it("renders the server name label in inline sidebar mode", () => {
    render(() => (
      <TextProvider locale="en" formatLocale={undefined}>
        <ServerMenu
          servers={[LOCAL_SERVER]}
          serverName="OpenBot"
          view="menu"
          onViewChange={vi.fn()}
          onSelect={vi.fn()}
          onAdd={vi.fn()}
          onOpenSettings={vi.fn()}
          onLeave={vi.fn()}
        />
      </TextProvider>
    ));

    expect(screen.getByText("OpenBot")).toBeInTheDocument();
  });

  it("keeps the dock server menu open when credits state updates asynchronously after refresh", async () => {
    const [creditsState, setCreditsState] = createSignal<CreditsMenu["state"]>(null);
    const creditsMenu = (): CreditsMenu => ({
      state: creditsState(),
      localServerId: LOCAL_SERVER_ID,
      onOpen: vi.fn(),
      onRefresh: () => {
        setCreditsState({
          available: true,
          currency: "usd",
          currencies: ["usd"],
          balance: 42,
          servers: [],
        });
      },
    });

    function DockHost() {
      const server = (
        <ServerMenu
          dock
          servers={[LOCAL_SERVER]}
          serverName="OpenBot"
          view="menu"
          onViewChange={vi.fn()}
          onSelect={vi.fn()}
          onAdd={vi.fn()}
          credits={creditsMenu()}
          onOpenSettings={vi.fn()}
          onLeave={vi.fn()}
        />
      );
      return (
        <PageDockFooter
          hidden={false}
          current="agents"
          pinned={["dashboard"]}
          onPinChange={vi.fn()}
          usageRows={[]}
          onAgents={vi.fn()}
          onDashboard={vi.fn()}
          onUsage={vi.fn()}
          onSettings={vi.fn()}
          server={server}
          help={<div />}
        />
      );
    }

    render(() => (
      <TextProvider locale="en" formatLocale={undefined}>
        <DockHost />
      </TextProvider>
    ));

    const trigger = screen.getByRole("button", { name: /OpenBot/ });
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole("menu")).toBeInTheDocument();
      expect(screen.getByText("42")).toBeInTheDocument();
    });
  });
});

function stubHeaderWidth(element: HTMLElement, width: number, scrollWidth = width): void {
  Object.defineProperty(element, "clientWidth", { configurable: true, get: () => width });
  Object.defineProperty(element, "offsetWidth", { configurable: true, get: () => width });
  Object.defineProperty(element, "scrollWidth", { configurable: true, get: () => scrollWidth });
}

describe("syncFloatingHeaderCenter", () => {
  it("centers the heading group when room allows and shifts left before touching actions", () => {
    const windowEl = document.createElement("div");
    windowEl.className = "app-window-floating";
    const header = document.createElement("header");
    header.style.paddingLeft = "60px";
    header.style.paddingRight = "60px";
    header.style.columnGap = "12px";

    const group = document.createElement("div");
    group.className = "conversation-heading-group";
    const actions = document.createElement("div");
    actions.className = "conversation-header-actions";
    header.append(group, actions);
    windowEl.append(header);
    document.body.append(windowEl);

    stubHeaderWidth(header, 1000);
    stubHeaderWidth(actions, 280);
    stubHeaderWidth(group, 140);
    syncFloatingHeaderCenter(header);
    expect(group.style.getPropertyValue("--floating-center-lead")).toBe("370px");

    stubHeaderWidth(group, 340);
    syncFloatingHeaderCenter(header);
    expect(group.style.getPropertyValue("--floating-center-lead")).toBe("248px");

    stubHeaderWidth(header, 650);
    syncFloatingHeaderCenter(header);
    expect(group.style.getPropertyValue("--floating-center-lead")).toBe("0px");

    windowEl.remove();
  });

  it("coalesces bursts of ResizeObserver notifications into one sync per animation frame", () => {
    const windowEl = document.createElement("div");
    windowEl.className = "app-window-floating";
    const header = document.createElement("header");
    header.style.paddingLeft = "60px";
    header.style.paddingRight = "60px";
    header.style.columnGap = "12px";

    const group = document.createElement("div");
    group.className = "conversation-heading-group";
    const actions = document.createElement("div");
    actions.className = "conversation-header-actions";
    header.append(group, actions);
    windowEl.append(header);
    document.body.append(windowEl);

    stubHeaderWidth(header, 1000);
    stubHeaderWidth(actions, 280);
    stubHeaderWidth(group, 140);

    const styleSpy = vi.spyOn(globalThis, "getComputedStyle");
    const stop = observeFloatingHeaderCenter(header);
    const initialCalls = styleSpy.mock.calls.length;

    vi.useFakeTimers();
    for (let index = 0; index < 20; index += 1) {
      stubHeaderWidth(header, 900 + index);
      TestResizeObserver.resize(header, "content-box");
    }
    expect(styleSpy.mock.calls.length).toBe(initialCalls);

    vi.advanceTimersByTime(20);
    expect(styleSpy.mock.calls.length).toBe(initialCalls + 1);
    expect(group.style.getPropertyValue("--floating-center-lead")).toBe("330px");

    stop();
    styleSpy.mockRestore();
    windowEl.remove();
  });
});

describe("PageDockFooter pinned shortcuts", () => {
  it("retains pinned shortcut buttons after hiding to zero width and restoring width", async () => {
    const observed: Element[] = [];
    class RecordingResizeObserver extends BaseResizeObserver {
      override observe(element: Element, options?: ResizeObserverOptions): void {
        observed.push(element);
        super.observe(element, options);
      }
    }
    globalThis.ResizeObserver = RecordingResizeObserver;

    const [hidden] = createSignal(false);
    render(() => (
      <TextProvider locale="en" formatLocale={undefined}>
        <PageDockFooter
          hidden={hidden()}
          current="agents"
          pinned={["dashboard", "schedule"]}
          onPinChange={vi.fn()}
          usageRows={[]}
          onAgents={vi.fn()}
          onDashboard={vi.fn()}
          onSchedule={vi.fn()}
          onUsage={vi.fn()}
          onSettings={vi.fn()}
          help={<div />}
        />
      </TextProvider>
    ));

    const settingsButton = screen.getByRole("button", { name: "Settings" });
    const [footerEl, leftEl] = observed;
    if (!footerEl || !leftEl) throw new Error("Expected ResizeObserver to observe footer and left elements");

    stubWidth(leftEl, 28);
    stubWidth(footerEl, 240);
    TestResizeObserver.resize(footerEl, "content-box");
    flushAnimationFrames(2);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Dashboard" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Schedule" })).toBeInTheDocument();
    });

    stubWidth(footerEl, 0);
    stubWidth(leftEl, 0);
    TestResizeObserver.resize(footerEl, "content-box");
    flushAnimationFrames(2);

    expect(screen.getByRole("button", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule" })).toBeInTheDocument();

    stubWidth(leftEl, 28);
    stubWidth(footerEl, 240);
    TestResizeObserver.resize(footerEl, "content-box");
    flushAnimationFrames(2);

    expect(screen.getByRole("button", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule" })).toBeInTheDocument();
    expect(settingsButton).toBeInTheDocument();
  });
});
