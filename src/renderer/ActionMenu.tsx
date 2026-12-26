import { useEffect, useId, useRef, useState } from "react";
import { Button, IconButton, type IconName } from "./ui";

export type MenuAction = {
  icon: IconName; label: string; description?: string; shortcut?: string; disabled?: boolean; run: () => void;
};

export function ActionMenu({ label, menuLabel = label, icon, triggerClass, showLabel, disabled, actions }: {
  label: string; menuLabel?: string; icon: IconName; triggerClass: string; showLabel?: boolean;
  disabled?: boolean; actions: MenuAction[];
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const id = useId();
  const items = () => Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || []);
  const position = () => {
    if (!trigger.current || !menu.current) return;
    const bounds = trigger.current.getBoundingClientRect();
    const width = Math.min(300, window.innerWidth - 24);
    menu.current.style.width = `${width}px`;
    menu.current.style.left = `${Math.max(12, Math.min(bounds.right - width, window.innerWidth - width - 12))}px`;
    menu.current.style.maxHeight = `${Math.max(80, window.innerHeight - bounds.bottom - 20)}px`;
    menu.current.style.top = `${bounds.bottom + 8}px`;
  };
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [open]);
  const close = (restoreFocus = true) => {
    menu.current?.hidePopover(); setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  };
  const show = (last = false) => {
    menu.current?.showPopover(); position(); setOpen(true);
    const enabled = items(); (last ? enabled.at(-1) : enabled[0])?.focus();
  };
  const triggerProps = {
    ref: trigger, icon, className: triggerClass, disabled, "aria-label": label,
    "aria-haspopup": "menu" as const, "aria-controls": id, "aria-expanded": open,
    onClick: () => open ? close() : show(),
    onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); show(event.key === "ArrowUp"); }
    }
  };
  return <>
    {showLabel ? <Button {...triggerProps} variant="quiet"><span>{label}</span></Button> :
      <IconButton {...triggerProps} title={label} />}
    <div ref={menu} id={id} popover="auto" className="header-more-menu" role="menu" aria-label={menuLabel}
      onToggle={event => setOpen(event.newState === "open")} onKeyDown={event => {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
        if (event.key === "Tab") { close(); return; }
        const enabled = items(), index = enabled.indexOf(document.activeElement as HTMLButtonElement);
        let next: number | undefined;
        if (event.key === "ArrowDown") next = (index + 1) % enabled.length;
        if (event.key === "ArrowUp") next = (index + enabled.length - 1) % enabled.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = enabled.length - 1;
        if (next !== undefined) { event.preventDefault(); enabled[next]?.focus(); }
      }}>
      {actions.map((action, index) => <Button key={action.label} variant="quiet" icon={action.icon} role="menuitem" tabIndex={-1}
        aria-label={action.label} aria-describedby={action.description ? id + "-" + index : undefined}
        aria-keyshortcuts={action.shortcut?.replace("Ctrl", "Control")}
        disabled={action.disabled} onClick={() => { close(); action.run(); }}>
        <span>{action.label}{action.description && <small id={id + "-" + index}>{action.description}</small>}</span>
        {action.shortcut && <kbd>{action.shortcut}</kbd>}
      </Button>)}
    </div>
  </>;
}
