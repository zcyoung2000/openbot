interface FloatingHeaderCenterSelectors {
  group: string;
  actions: string;
}

const DEFAULT_SELECTORS: FloatingHeaderCenterSelectors = {
  group: ":scope > .conversation-heading-group",
  actions: ":scope > .conversation-header-actions",
};

const FLOATING_LEAD_PROPERTY = "--floating-center-lead";

function elementOuterWidth(element: HTMLElement | null): number {
  if (!element) return 0;
  return Math.max(element.offsetWidth, element.scrollWidth);
}

function childHorizontalOverflow(parent: HTMLElement, selector: string): number {
  const child = parent.querySelector<HTMLElement>(selector);
  return child ? Math.max(0, child.scrollWidth - child.clientWidth) : 0;
}

function measureHeadingGroupWidth(group: HTMLElement): number {
  const extraOverflow =
    childHorizontalOverflow(group, ".agent-threads-tabs") || childHorizontalOverflow(group, ".conversation-agent-name");
  return elementOuterWidth(group) + extraOverflow;
}

export function syncFloatingHeaderCenter(
  header: HTMLElement,
  selectors: FloatingHeaderCenterSelectors = DEFAULT_SELECTORS,
): void {
  const group = header.querySelector<HTMLElement>(selectors.group);
  if (!group) return;

  const headerWidth = header.clientWidth;
  if (headerWidth <= 0 || !header.closest(".app-window-floating")) {
    if (group.style.getPropertyValue(FLOATING_LEAD_PROPERTY)) {
      group.style.removeProperty(FLOATING_LEAD_PROPERTY);
    }
    return;
  }

  const style = getComputedStyle(header);
  const rtl = style.direction === "rtl";
  const paddingStart =
    Number.parseFloat((rtl ? style.paddingRight : style.paddingLeft) || style.paddingInlineStart) || 0;
  const paddingEnd = Number.parseFloat((rtl ? style.paddingLeft : style.paddingRight) || style.paddingInlineEnd) || 0;
  const gap = Number.parseFloat(style.columnGap || style.gap) || 0;
  const actions = header.querySelector<HTMLElement>(selectors.actions);
  const actionsWidth = actions && actions.offsetWidth > 0 ? actions.offsetWidth + gap : 0;
  const groupWidth = measureHeadingGroupWidth(group);
  const available = headerWidth - paddingStart - paddingEnd - actionsWidth;
  const centeredLead = (headerWidth - groupWidth) / 2 - paddingStart;
  const maxLead = Math.max(0, available - groupWidth);
  const lead = Math.round(Math.max(0, Math.min(centeredLead, maxLead)));
  const next = `${lead}px`;

  if (group.style.getPropertyValue(FLOATING_LEAD_PROPERTY) !== next) {
    group.style.setProperty(FLOATING_LEAD_PROPERTY, next);
  }
}

export function observeFloatingHeaderCenter(
  header: HTMLElement,
  selectors: FloatingHeaderCenterSelectors = DEFAULT_SELECTORS,
): () => void {
  let frame = 0;
  const update = () => syncFloatingHeaderCenter(header, selectors);
  const schedule = () => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };
  const observer = new ResizeObserver(schedule);
  observer.observe(header);
  const group = header.querySelector<HTMLElement>(selectors.group);
  const actions = header.querySelector<HTMLElement>(selectors.actions);
  if (group) observer.observe(group);
  if (actions) observer.observe(actions);
  update();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}
