import { useEffect, useRef } from "react";

export type PageCommand = "delete" | "rotateLeft" | "rotateRight" | "duplicate" | "extract" | "reverse" | "odd" | "even";

const commands: { id: PageCommand; label: string; shortcut?: string }[] = [
  { id: "rotateLeft", label: "Rotate left", shortcut: "Shift+R" },
  { id: "rotateRight", label: "Rotate right", shortcut: "R" },
  { id: "duplicate", label: "Duplicate", shortcut: "Ctrl/⌘+D" },
  { id: "extract", label: "Extract selection" },
  { id: "reverse", label: "Reverse selection" },
  { id: "delete", label: "Delete", shortcut: "Delete" },
  { id: "odd", label: "Select odd" },
  { id: "even", label: "Select even" },
];

export function PageActions({ selectedCount, onCommand }: { selectedCount: number; onCommand: (command: PageCommand) => void }) {
  return <div className="page-command-bar" aria-label="Page draft actions">
    {commands.map(command => <button key={command.id} type="button" className="page-command"
      disabled={!selectedCount && command.id !== "odd" && command.id !== "even"}
      title={command.shortcut} onClick={() => onCommand(command.id)}>{command.label}</button>)}
  </div>;
}

export function PageContextMenu({ x, y, onCommand, onClose }: {
  x: number; y: number; onCommand: (command: PageCommand) => void; onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const dismiss = (event: PointerEvent) => { if (!menu.current?.contains(event.target as Node)) closeRef.current(); };
    document.addEventListener("pointerdown", dismiss);
    return () => { document.removeEventListener("pointerdown", dismiss); previous?.focus({ preventScroll: true }); };
  }, []);
  return <div className="page-context-menu" role="menu" ref={menu}
    style={{ left: Math.max(8, Math.min(x, window.innerWidth - 210)), top: Math.max(8, Math.min(y, window.innerHeight - 330)) }}
    onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        items[(current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
      }
    }}>
    {commands.map(command => <button key={command.id} role="menuitem" type="button" onClick={() => { onCommand(command.id); onClose(); }}>
      <span>{command.label}</span>{command.shortcut && <small>{command.shortcut}</small>}
    </button>)}
  </div>;
}
