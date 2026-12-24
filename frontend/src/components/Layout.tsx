import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Moon, Sun, X } from "lucide-react";
import { BrandMark } from "./Artwork";
import { SearchBar } from "./SearchBar";

function SearchDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    element?.querySelector("input")?.focus();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className="search-modal" aria-label="Tool search" onCancel={onClose}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal-title"><strong>Find a tool</strong><button className="icon-button" aria-label="Close search" onClick={onClose}><X size={18}/></button></div>
    <SearchBar autoFocus onNavigate={onClose}/>
  </dialog>;
}

function Navbar() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("docforge-theme-v2") === "dark" ? "dark" : "light"; }
    catch { return "light"; }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("docforge-theme-v2", theme); } catch { /* Storage may be unavailable. */ }
  }, [theme]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const input = document.querySelector<HTMLInputElement>(".workspace-search input");
        if (input && !searchOpen) input.focus();
        else setSearchOpen(open => !open);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [searchOpen]);
  useEffect(() => { setSearchOpen(false); }, [pathname]);
  const active = pathname === "/" || pathname.startsWith("/tools") ? "tools" : pathname.slice(1);
  return <>
    <header className="navbar"><div className="nav-inner container">
      <Link to="/" className="brand"><BrandMark/><span>DocForge</span></Link>
      <nav className="nav-links" aria-label="Main navigation">
        <Link className={active === "tools" ? "active" : ""} to="/tools">Tools</Link>
        <Link className={active === "students" ? "active" : ""} to="/students">Students</Link>
        <Link className={active === "about" ? "active" : ""} to="/about">About</Link>
      </nav>
      <button className="icon-button theme-toggle" aria-label="Toggle color theme" title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}>{theme === "light" ? <Moon size={18}/> : <Sun size={18}/>}</button>
    </div></header>
    {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)}/>}
  </>;
}

export function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <><Navbar/><main><Outlet/></main></>;
}
