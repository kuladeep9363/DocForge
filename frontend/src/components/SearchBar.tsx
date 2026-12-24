import { useState } from "react";
import { Search, ArrowRight, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { searchTools } from "../lib/tools";

type SearchBarProps = {
  autoFocus?: boolean;
  onNavigate?: () => void;
  value?: string;
  onChange?: (value: string) => void;
  inline?: boolean;
  placeholder?: string;
};

export function SearchBar({ autoFocus = false, onNavigate, value, onChange, inline = false, placeholder = "Search tools..." }: SearchBarProps) {
  const [localQuery, setLocalQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const query = value ?? localQuery;
  const setQuery = onChange ?? setLocalQuery;
  const results = searchTools(query).slice(0, 6);
  function openTool(route: string) {
    navigate(route);
    setFocused(false);
    setQuery("");
    onNavigate?.();
  }
  return <div className={`search-wrap ${inline ? "workspace-search" : ""}`}>
    <form className="search-bar" role="search" onSubmit={event => {
      event.preventDefault();
      if (!inline && results[0] && query.trim()) openTool(results[0].route);
    }}>
      <Search size={21} aria-hidden="true"/>
      <input autoFocus={autoFocus} aria-label="Search document tools" placeholder={placeholder} value={query}
        onChange={event => setQuery(event.target.value)} onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 150)}
        onKeyDown={event => { if (event.key === "Escape") { setQuery(""); setFocused(false); } }}/>
      {query ? <button type="button" className="clear-search" aria-label="Clear search" onClick={() => setQuery("")}><X size={17}/></button>
        : inline && <kbd>Ctrl / ⌘ K</kbd>}
    </form>
    {!inline && focused && query.trim() && <div className="search-results">
      {results.length ? results.map(tool => <button key={tool.id} onMouseDown={event => event.preventDefault()} onClick={() => openTool(tool.route)}>{tool.name}<ArrowRight size={16}/></button>) : <p>No matching tools.</p>}
    </div>}
  </div>;
}
