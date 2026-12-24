import { useState } from "react";
import { Routes, Route, Link, matchPath, Navigate, useLocation } from "react-router-dom";
import { SearchX, Sparkles, FileText, ArrowLeftRight, PanelsTopLeft, Minimize2, LockKeyhole, GraduationCap, Wrench, Images } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Layout } from "../components/Layout";
import { Section, ToolCard } from "../components/ui";
import { ToolWorkspace } from "../components/workspace/ToolWorkspace";
import { SearchBar } from "../components/SearchBar";
import { categories, searchTools, tools } from "../lib/tools";
import type { Category } from "../lib/tools";

const categoryIcons: Record<Category, LucideIcon> = {
  Conversion: ArrowLeftRight, "PDF Editing": PanelsTopLeft, Compression: Minimize2,
  Security: LockKeyhole, "Student Tools": GraduationCap, Utilities: Wrench, "Image Utilities": Images,
};

function categoryId(category: Category) {
  return `category-${category.toLowerCase().replace(/\s+/g, "-")}`;
}

function CategoryBrowser() {
  return <nav className="category-browser" aria-label="Browse tool categories">
    <div className="category-browser-heading">Browse by category</div>
    <div className="category-shortcuts">{categories.map(category => {
      const Icon = categoryIcons[category];
      const count = tools.filter(tool => tool.category === category).length;
      return <a key={category} href={`#${categoryId(category)}`} className="category-shortcut" data-category={category}>
        <span className="category-shortcut-icon"><Icon size={19} strokeWidth={1.8}/></span>
        <span><strong>{category}</strong><small>{count} {count === 1 ? "tool" : "tools"}</small></span>
      </a>;
    })}</div>
  </nav>;
}

function Workspace({ studentsOnly = false }: { studentsOnly?: boolean }) {
  const [query, setQuery] = useState("");
  const matches = searchTools(query).filter(tool => !studentsOnly || tool.category === "Student Tools");
  const visibleCategories = categories.filter(category => matches.some(tool => tool.category === category));
  return <div className="workspace container">
    <div className="workspace-heading">
      {!studentsOnly && <>
        <span className="heading-kicker"><Sparkles size={14}/> Document workspace</span>
        <span className="heading-decoration decoration-file" aria-hidden="true"><FileText size={22}/></span>
        <span className="heading-decoration decoration-convert" aria-hidden="true"><ArrowLeftRight size={22}/></span>
      </>}
      <h1>{studentsOnly ? "Student tools" : <>Your document <em>tools</em></>}</h1>
      <p>{studentsOnly ? "Find tools for notes, assignments, and lecture slides." : "Find a tool to convert, organize, and prepare your documents."}</p>
    </div>
    <SearchBar value={query} onChange={setQuery} inline placeholder={studentsOnly ? "Search student tools..." : "Search tools..."}/>
    {!studentsOnly && !query.trim() && <CategoryBrowser/>}
    {query.trim() && <div className="result-summary" role="status">{matches.length} {matches.length === 1 ? "tool" : "tools"} found</div>}
    {visibleCategories.length ? <div className="catalog">
      {visibleCategories.map(category => <Section key={category} id={categoryId(category)} className="catalog-section">
        <h2>{category}</h2>
        <div className="tools-grid">{matches.filter(tool => tool.category === category).map(tool =>
          <ToolCard key={tool.id} tool={tool}/>
        )}</div>
      </Section>)}
    </div> : <div className="empty-state"><SearchX size={24}/><strong>No matching tools</strong><p>Try a different tool name or keyword.</p></div>}
  </div>;
}

function ToolPage() {
  const { pathname } = useLocation();
  if (pathname === "/tools/images-pdf") return <Navigate to="/tools/pdf-images?direction=images-to-pdf" replace/>;
  const tool = tools.find(item => matchPath(item.route, pathname));
  if (!tool) return <NotFound/>;
  return <ToolWorkspace key={tool.id} tool={tool}/>;
}

function About() {
  return <div className="container inner-page about-page"><h1>About DocForge</h1>
    <p className="page-intro">DocForge is a document workspace for students, researchers, and professionals.</p>
    <p>Tools are being introduced incrementally. The current workspace provides tool discovery and navigation. File processing is planned for future milestones.</p>
  </div>;
}

function NotFound() {
  return <div className="container inner-page"><h1>Page not found</h1><p className="page-intro">This page is unavailable.</p><Link className="text-link" to="/">Return to workspace</Link></div>;
}

export function App() {
  return <Routes><Route element={<Layout/>}>
    <Route index element={<Workspace key="home"/>}/>
    <Route path="tools" element={<Workspace key="tools"/>}/>
    <Route path="students" element={<Workspace key="students" studentsOnly/>}/>
    <Route path="about" element={<About/>}/>
    <Route path="tools/:id" element={<ToolPage/>}/>
    <Route path="*" element={<NotFound/>}/>
  </Route></Routes>;
}
