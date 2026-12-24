import { Slot } from "@radix-ui/react-slot";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeftRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Tool } from "../lib/tools";
import { FormatArtwork } from "./Artwork";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; asChild?: boolean };
export function Button({ variant = "primary", asChild, className = "", ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component className={`button button-${variant} ${className}`} {...props}/>;
}
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}
export function Section({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={className}>{children}</section>;
}
export function ToolCard({ tool }: { tool: Tool }) {
  const Icon = tool.icon;
  const reducedMotion = useReducedMotion();
  const formats: Record<string, [string, string]> = {
    "pdf-word": ["PDF", "DOCX"], "pdf-powerpoint": ["PDF", "PPTX"],
  };
  const artwork = formats[tool.id];
  return <motion.div whileHover={reducedMotion ? undefined : { y: -2 }} whileTap={reducedMotion ? undefined : { scale: 0.99 }} transition={{ duration: 0.14 }}>
    <Link className={`tool-card${artwork ? " conversion-card" : ""}`} data-category={tool.category} data-tool={tool.id} to={tool.route}>
      {artwork ? <span className="conversion-label"><ArrowLeftRight size={14}/> Two-way conversion</span>
        : <span className="tool-icon"><Icon size={20} strokeWidth={1.7}/></span>}
      <span className="tool-copy"><strong>{tool.name}</strong><span className="tool-description">{tool.description}</span></span>
      {artwork && <FormatArtwork from={artwork[0]} to={artwork[1]}/>}
      <ArrowUpRight className="card-arrow" size={15} aria-hidden="true"/>
    </Link>
  </motion.div>;
}
