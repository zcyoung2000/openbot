import type { AppInfo } from "@openbot/contracts/ipc";
import { TextProvider } from "@openbot/ui/text";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { LayoutProvider } from "./layout";
import { PlatformProvider } from "./platform";
import { WorkspaceFrame } from "./WorkspaceFrame";

const TEST_APP_INFO: AppInfo = {
  name: "OpenBot",
  version: "1.0.0",
  platform: "darwin",
  variant: "production",
};

function renderFrame(windowPage: "agents" | "tasks" | "settings", onBackToAgents: () => void) {
  render(() => (
    <TextProvider locale="en" formatLocale={undefined}>
      <PlatformProvider appInfo={TEST_APP_INFO}>
        <LayoutProvider>
          <WorkspaceFrame
            compact={false}
            floatingUi
            blockedServer={null}
            onRetryServer={vi.fn(async () => undefined)}
            planDeletesAt={() => null}
            left={<div />}
            windowPage={windowPage}
            onBackToAgents={onBackToAgents}
            topRowControls={{ history: false, toggle: false, update: false }}
          >
            <div />
          </WorkspaceFrame>
        </LayoutProvider>
      </PlatformProvider>
    </TextProvider>
  ));
}

describe("WorkspaceFrame floating controls", () => {
  it("shows the Back button and hides the sidebar toggle on the topics page", () => {
    const onBack = vi.fn();
    renderFrame("tasks", onBack);

    const backButton = screen.getByRole("button", { name: "Back" });
    expect(backButton).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Collapse sidebar" })).toBeNull();

    fireEvent.click(backButton);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("shows the sidebar toggle instead of the Back button on the agents page", () => {
    renderFrame("agents", vi.fn());

    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("shows the Back button on secondary pages", () => {
    renderFrame("settings", vi.fn());

    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Collapse sidebar" })).toBeNull();
  });
});
