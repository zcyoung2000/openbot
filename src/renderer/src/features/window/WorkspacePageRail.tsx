import { isUpdateActivePhase } from "@openbot/contracts/ipc";
import { AGENT_TASKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { CRM_CAPABILITY } from "@openbot/contracts/team-protocol/crm-v1";
import { MACHINE_RESOURCES_CAPABILITY } from "@openbot/contracts/team-protocol/machine-resources-v1";
import { creditsRailWallet } from "@openbot/ui/features/credits/credits-store";
import { RailMoveCreditsDialog } from "@openbot/ui/features/credits/MoveCreditsDialog";
import { ServerMenu } from "@openbot/ui/features/servers/ServerMenu";
import { PageDockFooter, PageRail, type PageRailPage } from "@openbot/ui/features/window/PageRail";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, Show } from "solid-js";
import { appPort } from "../../app-port";
import { useLayout } from "../../layout";
import { WorkflowsPage } from "../../lazy-views";
import { usePlatform } from "../../platform";
import { useAuth } from "../account/account-context";
import { useAgents } from "../agents/agents-context";
import { useCreditModels } from "../credits/credits-context";
import { useCustomAgents } from "../custom-agents/custom-agents-context";
import { serverHasDashboard } from "../dashboard/dashboard-access";
import { createDashboardCardCount } from "../dashboard/dashboard-card-count";
import { dashboardPort } from "../dashboard/dashboard-port";
import { serverHasEmail } from "../email/email-access";
import { serverHasStorage } from "../files/storage-usage";
import { createCreditAgentsRail } from "../servers/credit-agents-rail";
import { openCreditPrices } from "../servers/credit-prices";
import { useServerActions } from "../servers/server-actions";
import {
  activeServerHasProviderSettings,
  serverCanAdminister,
  serverSupportsCapability,
} from "../servers/server-capabilities";
import { useServerSettings } from "../servers/server-settings";
import { useServers } from "../servers/servers-context";
import { useSettings } from "../settings/settings-context";
import { useUpdates } from "../updates/updates-context";
import { useWhatsNew } from "../updates/whats-new-context";
import { usePlanLimitRows } from "../usage/plan-limit-rows";
import { useUsage } from "../usage/usage-context";
import { createWorkflowMediaCredits } from "../workflows/workflow-media-credits";
import { desktopMediaCredits } from "../workflows/workflows-port";
import { useWrapped } from "../wrapped/wrapped-context";
import { RailHelpMenu } from "./RailHelpMenu";
import { createRailServerResources } from "./rail-server-resources";
import { useWindowPage } from "./window-page-context";

export function WorkspacePageRail(props: { hidden: boolean; mode?: "rail" | "dock" | undefined }) {
  const text = useText();
  const windowPage = useWindowPage();
  const wrapped = useWrapped();
  const { openAppSettings, setSkillsMarketplaceOpen, setPendingPluginSlug, setPendingPluginConnect } = useSettings();
  const usage = useUsage();
  const creditModels = useCreditModels();
  const updates = useUpdates();
  const layout = useLayout();
  const whatsNew = useWhatsNew();
  const { activeServer } = useServers();
  const platform = usePlatform();
  const serverActions = useServerActions();
  const { openServerSettings, serverSettingsTarget, serverSettingsShownSection } = useServerSettings();
  const logo = createMemo(() => {
    const info = platform.appInfo();
    return info && info.platform !== "darwin" ? { variant: info.variant } : undefined;
  });
  const usageRows = usePlanLimitRows();
  const auth = useAuth();
  const { refreshHostAccountUsage } = useAgents();
  async function refreshUsage() {
    const key = auth.accountUsageTargetKey();
    await Promise.all([refreshHostAccountUsage(), key && auth.refreshAccountUsage(key)]);
  }
  const usagePace = createMemo(() => ({
    shown: layout.usagePaceShown(),
    onChange: layout.setUsagePaceShown,
  }));
  const mediaCredits = createWorkflowMediaCredits(
    () => (windowPage.page() === "workflows" ? usage.state.serverId : null),
    desktopMediaCredits,
  );
  const serverResources = createRailServerResources({
    target: () => {
      const server = activeServer();
      return serverCanAdminister(server, MACHINE_RESOURCES_CAPABILITY) &&
        (server.kind === "local" || server.state === "online")
        ? server.id
        : null;
    },
    title: () => activeServer()?.name ?? text.t("sidebar.topbar.localServer"),
    read: (serverId) => window.openbot.storage.getMachineMetrics(serverId),
  });
  const { customAgentUsage } = useCustomAgents();
  const localAgentUsage = createMemo(() => (activeServer()?.kind === "local" ? customAgentUsage() : []));
  const updateNotice = createMemo(() => {
    const phase = updates.status().phase;
    if (!layout.leftPanelCompact() || !isUpdateActivePhase(phase)) return undefined;
    return text.t(phase === "ready" || phase === "installing" ? "account.update.ready" : "account.update.available");
  });
  const tasksAvailable = createMemo(() => {
    const server = activeServer();
    return !server || server.kind === "local" || serverSupportsCapability(server, AGENT_TASKS_CAPABILITY);
  });
  const libraryAvailable = createMemo(() => serverHasStorage(activeServer()));
  const providerSettingsServerId = createMemo(() => {
    const server = activeServer();
    return server && activeServerHasProviderSettings(server) ? server.id : null;
  });
  const crmShown = createMemo(() => serverCanAdminister(activeServer(), CRM_CAPABILITY) && usage.crmEnabled() === true);
  const emailShown = createMemo(() => serverHasEmail(activeServer()) && usage.emailEnabled() === true);
  const emailWindowServerId = createMemo(() => {
    const server = activeServer();
    if (!server || !emailShown() || !platform.appInfo() || platform.secondaryWindow) return null;
    return server.id;
  });
  const dashboardShown = createMemo(() => serverHasDashboard(activeServer()));
  const dashboardWindowServerId = createMemo(() => {
    const server = activeServer();
    if (!server || !dashboardShown() || !platform.appInfo() || platform.secondaryWindow) return null;
    return server.id;
  });
  const dashboardCards = createDashboardCardCount(() => {
    const server = activeServer();
    return serverHasDashboard(server) ? server.id : null;
  }, dashboardPort);
  const creditWallet = createMemo(() => {
    const menu = windowPage.creditsMenu();
    return creditsRailWallet(menu.state, activeServer() ?? null, menu.localServerId);
  });
  const [movingCredits, setMovingCredits] = createSignal(false);
  const creditsAvailable = createMemo(() => windowPage.creditsAvailable());
  const creditMovable = createMemo(() => Boolean(creditWallet()?.movable));
  const creditAgents = createCreditAgentsRail({
    server: activeServer,
    shown: () => creditsAvailable(),
    calls: window.openbot.hostAdmin,
    asks: {
      readMuted: (serverId) => window.openbot.agent.readCreditsAskMuted(serverId),
      setMuted: (muted, serverId) => window.openbot.agent.setCreditsAskMuted({ muted }, serverId),
    },
  });
  const handleMediaCredits = (provider: "sunra" | "higgsfield") => {
    windowPage.leavePricing();
    setPendingPluginConnect(false);
    setPendingPluginSlug(provider);
    setSkillsMarketplaceOpen(true);
  };
  const handleAgents = () => {
    windowPage.showAgents();
    if (layout.sidebarClosed()) layout.setSidebarClosed(false);
  };
  const handleWorkflows = () => windowPage.openWorkflows(null);
  const handlePreloadWorkflows = () => void WorkflowsPage.preload();
  const handleCreditPrices = () => openCreditPrices(appPort().openUrl);
  const handleMarketplace = () => {
    windowPage.leavePricing();
    setSkillsMarketplaceOpen(true);
  };
  const handleSettings = (button: HTMLElement) =>
    updateNotice() ? openAppSettings(button, "updates") : windowPage.openSettings(button);
  const handleCrmConnectors = (button: HTMLElement) => windowPage.openCrm(button, true);
  const handleCredits = () => windowPage.openCredits(creditWallet()?.serverId ?? null);
  const handleCreditMove = () => setMovingCredits(true);
  const handleProviders = (button: HTMLElement) => {
    const serverId = providerSettingsServerId();
    if (serverId) openServerSettings(serverId, button, "providers");
  };
  const handleEmailWindow = () => {
    const serverId = emailWindowServerId();
    if (serverId) void appPort().openEmailWindow({ serverId });
  };
  const handleDashboardWindow = () => {
    const serverId = dashboardWindowServerId();
    if (serverId) void appPort().openDashboardWindow({ serverId });
  };
  const onDashboard = createMemo(() => (dashboardShown() ? windowPage.openDashboard : undefined));
  const onDashboardWindow = createMemo(() => (dashboardWindowServerId() ? handleDashboardWindow : undefined));
  const onTasks = createMemo(() => (tasksAvailable() ? windowPage.openTasks : undefined));
  const onLibrary = createMemo(() => (libraryAvailable() ? windowPage.openLibrary : undefined));
  const onProviders = createMemo(() => (providerSettingsServerId() ? handleProviders : undefined));
  const onCrm = createMemo(() => (crmShown() ? windowPage.openCrm : undefined));
  const onCrmConnectors = createMemo(() => (crmShown() ? handleCrmConnectors : undefined));
  const onEmail = createMemo(() => (emailShown() ? windowPage.openEmail : undefined));
  const onEmailWindow = createMemo(() => (emailWindowServerId() ? handleEmailWindow : undefined));
  const onCredits = createMemo(() => (creditsAvailable() ? handleCredits : undefined));
  const onCreditMove = createMemo(() => (creditMovable() ? handleCreditMove : undefined));
  const current = createMemo((): PageRailPage | null => {
    const page = windowPage.page();
    if (page === "agents") return "agents";
    if (page === "server-settings") {
      const providers =
        serverSettingsShownSection() === "providers" && serverSettingsTarget()?.id === activeServer()?.id;
      return providers ? "providers" : null;
    }
    return page === "pricing" ? null : page;
  });
  const dockMode = () => props.mode === "dock";
  const railPinned = createMemo(() => {
    const dashboard = dashboardCards() > 0 || current() === "dashboard";
    if (dockMode())
      return layout.railPinnedWithContent(dashboard ? ["dashboard", "tasks", "schedule"] : ["tasks", "schedule"]);
    return layout.railPinnedWithContent(dashboard ? ["dashboard"] : []);
  });
  const activeServerName = () => activeServer()?.name ?? text.t("sidebar.topbar.localServer");
  const movingCreditWallet = () => (movingCredits() ? (creditWallet()?.movable ?? null) : null);
  function renderServer(dock: boolean): JSX.Element {
    const serverView = () => (dock ? "menu" : layout.serverView());
    return (
      <>
        <Show when={platform.appInfo()}>
          <ServerMenu
            rail={!dock}
            dock={dock}
            serverName={activeServerName()}
            servers={serverActions.orderedServers()}
            view={serverView()}
            onViewChange={layout.setServerView}
            onSelect={serverActions.select}
            onAdd={serverActions.add}
            onCreateLocal={serverActions.addMenuCreateLocal()}
            onInstallServer={serverActions.addMenuInstallServer()}
            addCreatesServer={serverActions.addCreatesServer()}
            hiddenServers={serverActions.hiddenServers()}
            credits={windowPage.creditsMenu()}
            wrapped={wrapped.entry()}
            {...serverActions.callbacks}
          />
        </Show>
        <Show when={movingCreditWallet()}>
          {(wallet) => (
            <RailMoveCreditsDialog
              calls={() => appPort().credits}
              server={wallet()}
              onChange={windowPage.adoptCredits}
              onClose={() => setMovingCredits(false)}
            />
          )}
        </Show>
      </>
    );
  }
  function RailView() {
    return (
      <PageRail
        hidden={props.hidden}
        current={current()}
        pinned={railPinned()}
        onPinChange={layout.setRailPinned}
        usageRows={usageRows()}
        onRefreshUsage={refreshUsage}
        serverResources={serverResources()}
        usagePace={usagePace()}
        customAgentUsage={localAgentUsage()}
        mediaCredits={mediaCredits()}
        creditModels={creditModels()}
        onMediaCredits={handleMediaCredits}
        onAgents={handleAgents}
        onDashboard={onDashboard()}
        onDashboardWindow={onDashboardWindow()}
        onWorkflows={handleWorkflows}
        onPreloadWorkflows={handlePreloadWorkflows}
        onSchedule={windowPage.openSchedule}
        onTasks={onTasks()}
        onUsage={windowPage.openUsage}
        onLibrary={onLibrary()}
        onProviders={onProviders()}
        onCrm={onCrm()}
        onCrmConnectors={onCrmConnectors()}
        onEmail={onEmail()}
        onEmailWindow={onEmailWindow()}
        onCredits={onCredits()}
        creditBalance={creditWallet()?.balance}
        creditWelcome={creditWallet()?.welcome}
        creditWalletName={creditWallet()?.name}
        onCreditMove={onCreditMove()}
        onCreditPrices={handleCreditPrices}
        creditAgents={creditAgents.agents()}
        onCreditAgentsChange={creditAgents.change()}
        creditAsk={creditAgents.ask()}
        onCreditAskChange={creditAgents.changeAsk()}
        hiddenItems={layout.railHidden()}
        onHiddenChange={layout.setRailHidden}
        onMarketplace={handleMarketplace}
        onSettings={handleSettings}
        settingsNotice={updateNotice()}
        logo={logo()}
        server={renderServer(false)}
        help={
          <RailHelpMenu
            version={whatsNew.state.version}
            onOpenWhatsNew={whatsNew.reopen}
            onOpenLink={(destination) => void appPort().openExternal(destination)}
            onOpenUrl={appPort().openUrl}
          />
        }
      />
    );
  }
  function DockView() {
    return (
      <PageDockFooter
        hidden={props.hidden}
        current={current()}
        pinned={railPinned()}
        onPinChange={layout.setRailPinned}
        usageRows={usageRows()}
        onRefreshUsage={refreshUsage}
        serverResources={serverResources()}
        hiddenItems={layout.railHidden()}
        onHiddenChange={layout.setRailHidden}
        usagePace={usagePace()}
        onAgents={handleAgents}
        onDashboard={onDashboard()}
        onDashboardWindow={onDashboardWindow()}
        onWorkflows={handleWorkflows}
        onPreloadWorkflows={handlePreloadWorkflows}
        onSchedule={windowPage.openSchedule}
        onTasks={onTasks()}
        onUsage={windowPage.openUsage}
        onLibrary={onLibrary()}
        onProviders={onProviders()}
        onCrm={onCrm()}
        onCrmConnectors={onCrmConnectors()}
        onEmail={onEmail()}
        onEmailWindow={onEmailWindow()}
        onCredits={onCredits()}
        onMarketplace={handleMarketplace}
        onSettings={handleSettings}
        settingsNotice={updateNotice()}
        server={renderServer(true)}
      />
    );
  }
  return (
    <Show when={dockMode()} fallback={<RailView />}>
      <DockView />
    </Show>
  );
}
