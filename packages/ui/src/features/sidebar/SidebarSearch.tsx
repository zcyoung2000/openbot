import { Bot, Button, DropdownMenu, FolderPlus, Hash, Puzzle } from "@openbot/ui";
import { Show } from "solid-js";
import { useText } from "../../text";
import { SidebarFilterMenu } from "./SidebarFilterMenu";
import { PlusIcon, SearchIcon } from "./SidebarIcons";
import { useSidebarScope } from "./sidebar-scope";
import { SIDEBAR_ALL_TAB_ID } from "./sidebar-tabs";

export function SidebarNewMenu(props: { includeMarketplace?: boolean | undefined }) {
  const { layoutMutable, props: sidebar, startCreateSection } = useSidebarScope();
  const { t } = useText();
  const marketplaceVisible = () => props.includeMarketplace === true && sidebar.marketplaceSupported !== false;
  return (
    <Show
      when={sidebar.createSupported !== false || sidebar.onCreateChannel || layoutMutable() || marketplaceVisible()}
    >
      <DropdownMenu.Root placement="bottom-end" gutter={4}>
        <DropdownMenu.Trigger
          class="sidebar-icon-button sidebar-new-button no-drag"
          aria-label={sidebar.onCreateChannel ? t("sidebar.new.menuWithChannel") : t("sidebar.new.menu")}
          aria-hidden={sidebar.compact ? "true" : undefined}
          tabindex={sidebar.compact ? -1 : 0}
        >
          <PlusIcon />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <Show when={sidebar.createSupported !== false}>
              <DropdownMenu.Item onSelectAfterClose={sidebar.onCreateAgent}>
                <Bot aria-hidden="true" />
                {t("sidebar.new.agent")}
              </DropdownMenu.Item>
            </Show>
            <Show when={sidebar.onCreateChannel}>
              <DropdownMenu.Item onSelectAfterClose={() => sidebar.onCreateChannel?.()}>
                <Hash aria-hidden="true" />
                {t("sidebar.new.channel")}
              </DropdownMenu.Item>
            </Show>
            <Show when={layoutMutable()}>
              <DropdownMenu.Item onSelectAfterClose={() => startCreateSection()}>
                <FolderPlus aria-hidden="true" />
                {t("sidebar.new.section")}
              </DropdownMenu.Item>
            </Show>
            <Show when={marketplaceVisible()}>
              <DropdownMenu.Separator />
              <DropdownMenu.Item onSelectAfterClose={sidebar.onOpenMarketplace}>
                <Puzzle aria-hidden="true" />
                {t("sidebar.topbar.marketplace")}
              </DropdownMenu.Item>
            </Show>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </Show>
  );
}

export function SidebarSearch() {
  const { filterDrawerOpen, listFiltered, props, sidebarTabs } = useSidebarScope();
  const { t } = useText();
  const visible = () =>
    !props.floatingUi ||
    props.compact ||
    filterDrawerOpen() ||
    listFiltered() ||
    sidebarTabs.activeTab()?.id !== SIDEBAR_ALL_TAB_ID;
  return (
    <Show when={visible()}>
      <div class={["sidebar-search-wrap", { "sidebar-search-drawer": props.floatingUi === true && !props.compact }]}>
        <Button
          variant="ghost"
          type="button"
          class="search-field sidebar-search-trigger"
          aria-label={t("conversation.globalSearch.title")}
          aria-haspopup="dialog"
          aria-hidden={props.compact ? "true" : undefined}
          tabindex={props.compact ? -1 : 0}
          onClick={props.onOpenSearch}
        >
          <SearchIcon />
          <span class="sidebar-search-placeholder">{t("common.search")}</span>
        </Button>
        <SidebarFilterMenu />
        <Show when={!props.floatingUi}>
          <SidebarNewMenu />
        </Show>
        <Button
          variant="ghost"
          type="button"
          class="sidebar-compact-search"
          aria-label={t("conversation.globalSearch.title")}
          aria-haspopup="dialog"
          aria-hidden={props.compact ? undefined : "true"}
          tabindex={props.compact ? 0 : -1}
          onClick={props.onOpenSearch}
        >
          <SearchIcon />
        </Button>
      </div>
    </Show>
  );
}
