import {
  ArrowLeftRight, FileText, Presentation, Images, Files, Scissors,
  Trash2, ListFilter, RotateCw, Grip, Minimize2, LockKeyhole, LockKeyholeOpen,
  Stamp, Layers, GraduationCap, BookOpen, ClipboardList, ListOrdered, ArrowDownUp,
  List, ListChecks, FileMinus, Copy, PanelTop, FolderOpen, Files as BatchIcon,
  FileSearch, Image, Replace, Maximize2, Archive, PanelsTopLeft
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const categories = ["Conversion", "PDF Editing", "Compression", "Security", "Student Tools", "Utilities", "Image Utilities"] as const;
export type Category = typeof categories[number];

export interface Tool {
  id: string;
  name: string;
  description: string;
  category: Category;
  keywords: readonly string[];
  icon: LucideIcon;
  route: `/tools/${string}`;
  supportedInput: readonly string[];
  inputFormat: string;
  outputFormat: string;
  selection: "single" | "multiple";
  executable?: boolean;
  minFiles?: number;
  defaultOutputName?: string;
}

type ToolDefinition = Omit<Tool, "route" | "selection"> & { selection?: Tool["selection"] };

function defineTool(definition: ToolDefinition): Tool {
  return { ...definition, selection: definition.selection ?? "single", route: `/tools/${definition.id}` };
}

const definitions = [
  { executable: true, defaultOutputName: "converted.docx", id: "pdf-word", name: "PDF ⇄ DOCX", description: "Convert PDF and Word documents.", category: "Conversion", icon: FileText, keywords: ["word","docx","convert"], supportedInput: ["pdf","docx"], inputFormat: "PDF or DOCX", outputFormat: "DOCX or PDF" },
  { executable: true, defaultOutputName: "converted.pptx", id: "pdf-powerpoint", name: "PDF ⇄ PPTX", description: "Convert PDFs and presentations.", category: "Conversion", icon: Presentation, keywords: ["powerpoint","ppt","slides","convert"], supportedInput: ["pdf","pptx"], inputFormat: "PDF or PPTX", outputFormat: "PPTX or PDF" },
  { executable: true, defaultOutputName: "pdf-pages.zip", id: "pdf-images", name: "PDF ⇄ Images", description: "Convert between PDFs and images.", category: "Conversion", icon: Images, keywords: ["images","jpg","png","photo","convert"], supportedInput: ["pdf","jpg","jpeg","png","webp"], inputFormat: "PDF or image files", outputFormat: "Images or PDF" },
  { selection: "multiple", executable: true, minFiles: 2, defaultOutputName: "merged.pdf", id: "merge-pdf", name: "Merge PDF", description: "Combine PDF files.", category: "PDF Editing", icon: Files, keywords: ["merge","combine","join"], supportedInput: ["pdf"], inputFormat: "Multiple PDFs", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "split-pages.zip", id: "split-pdf", name: "Split PDF", description: "Split a PDF into files.", category: "PDF Editing", icon: Scissors, keywords: ["split","separate"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "ZIP of PDFs" },
  { executable: true, defaultOutputName: "updated.pdf", id: "delete-pages", name: "Delete pages", description: "Remove selected pages.", category: "PDF Editing", icon: Trash2, keywords: ["delete","pages","remove","edit"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "extracted.pdf", id: "extract-pages", name: "Extract pages", description: "Save selected pages separately.", category: "PDF Editing", icon: ListFilter, keywords: ["extract","pages","select"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "rotated.pdf", id: "rotate-pages", name: "Rotate pages", description: "Change page orientation.", category: "PDF Editing", icon: RotateCw, keywords: ["rotate","pages","turn","edit"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "reordered.pdf", id: "reorder-pages", name: "Reorder pages", description: "Arrange pages in a new order.", category: "PDF Editing", icon: Grip, keywords: ["reorder","pages","rearrange","edit","sort"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "edited.pdf", id: "pdf-editor", name: "PDF Editor", description: "Organize pages visually.", category: "PDF Editing", icon: PanelsTopLeft, keywords: ["editor","edit","rearrange","rotate","delete"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "duplicated.pdf", id: "duplicate-pages", name: "Duplicate pages", description: "Copy selected pages.", category: "PDF Editing", icon: Copy, keywords: ["duplicate","pages","repeat","edit"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "with-blanks.pdf", id: "insert-blank", name: "Insert blank pages", description: "Add blank pages to a PDF.", category: "PDF Editing", icon: FileMinus, keywords: ["insert","blank","edit"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "compressed.pdf", id: "compress-pdf", name: "Compress PDF", description: "Reduce PDF file size.", category: "Compression", icon: Minimize2, keywords: ["compress","reduce","size","optimize","quality"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { id: "password-protect", name: "Password protect", description: "Add a password to a PDF.", category: "Security", icon: LockKeyhole, keywords: ["password","protect","encrypt"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { id: "remove-password", name: "Remove password", description: "Remove a known PDF password.", category: "Security", icon: LockKeyholeOpen, keywords: ["remove","password","decrypt"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "watermarked.pdf", id: "watermark", name: "Watermark", description: "Add a document watermark.", category: "Security", icon: Stamp, keywords: ["watermark","stamp","overlay"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "flattened.pdf", id: "flatten-pdf", name: "Flatten PDF", description: "Flatten document annotations and forms.", category: "Security", icon: Layers, keywords: ["flatten","forms","annotations"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "extracted.pdf", id: "smart-extractor", name: "Smart Page Extractor", description: "Extract multiple page ranges.", category: "Student Tools", icon: ListChecks, keywords: ["smart","extractor","student","extract","ranges","31-48"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, minFiles: 2, defaultOutputName: "semester-notes.pdf", selection: "multiple", id: "semester-merger", name: "Semester Notes Merger", description: "Order and combine unit PDFs.", category: "Student Tools", icon: BookOpen, keywords: ["semester","merger","student","notes","merge","combine"], supportedInput: ["pdf"], inputFormat: "Multiple PDFs", outputFormat: "PDF" },
  { executable: true, minFiles: 2, defaultOutputName: "assignment.pdf", selection: "multiple", id: "assignment-binder", name: "Assignment Binder", description: "Bind assignment sections in order.", category: "Student Tools", icon: ClipboardList, keywords: ["assignment","binder","student","cover","certificate","appendix","combine"], supportedInput: ["pdf"], inputFormat: "Multiple PDFs", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "cleaned-slides.pdf", id: "lecture-cleaner", name: "Lecture Slide Cleaner", description: "Review repeated lecture slides.", category: "Student Tools", icon: GraduationCap, keywords: ["lecture","cleaner","student","powerpoint","ppt","animation","duplicate"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "reversed.pdf", id: "reverse-pages", name: "Reverse pages", description: "Reverse the page order.", category: "Utilities", icon: ArrowDownUp, keywords: ["reverse","pages","order"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "odd-pages.pdf", id: "odd-pages", name: "Extract odd pages", description: "Keep odd-numbered pages.", category: "Utilities", icon: List, keywords: ["odd","pages","extract"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "even-pages.pdf", id: "even-pages", name: "Extract even pages", description: "Keep even-numbered pages.", category: "Utilities", icon: ListOrdered, keywords: ["even","pages","extract"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "without-blanks.pdf", id: "remove-blank", name: "Remove blank pages", description: "Review and remove blank pages.", category: "Utilities", icon: FileMinus, keywords: ["remove","blank","delete","empty"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "without-duplicates.pdf", id: "detect-duplicates", name: "Detect consecutive duplicates", description: "Review adjacent duplicate pages.", category: "Utilities", icon: Copy, keywords: ["detect","duplicates","similar","repeated"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "Review results" },
  { executable: true, defaultOutputName: "headers-footers.pdf", id: "header-footer", name: "Add header/footer", description: "Add text to page margins.", category: "Utilities", icon: PanelTop, keywords: ["header","footer","text"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "numbered.pdf", id: "page-numbers", name: "Page numbers", description: "Add numbering to pages.", category: "Utilities", icon: ListOrdered, keywords: ["page","numbers","numbering","footer"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "metadata.json", id: "metadata", name: "Metadata viewer", description: "Inspect document properties.", category: "Utilities", icon: FileSearch, keywords: ["metadata","information","details"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "Metadata view" },
  { executable: true, defaultOutputName: "batch-results.zip", selection: "multiple", id: "batch", name: "Batch processing", description: "Apply the same action to multiple PDFs.", category: "Utilities", icon: BatchIcon, keywords: ["batch","multiple","files"], supportedInput: ["pdf"], inputFormat: "PDF files", outputFormat: "ZIP of PDFs" },
  { selection: "multiple", id: "folder-upload", name: "Folder upload", description: "Select documents from a folder.", category: "Utilities", icon: FolderOpen, keywords: ["folder","upload","directory","batch"], supportedInput: ["pdf","docx","pptx","jpg","jpeg","png","webp"], inputFormat: "Folder of supported files", outputFormat: "File selection" },
  { executable: true, defaultOutputName: "embedded-images.zip", id: "extract-images", name: "Extract images", description: "Export embedded PDF images.", category: "Image Utilities", icon: Image, keywords: ["extract","images","photos"], supportedInput: ["pdf"], inputFormat: "PDF", outputFormat: "ZIP of images" },
  { executable: true, defaultOutputName: "updated.pdf", selection: "multiple", id: "replace-images", name: "Replace images", description: "Replace an embedded image in a PDF.", category: "Image Utilities", icon: Replace, keywords: ["replace","images","photo"], supportedInput: ["pdf","jpg","jpeg","png","webp"], inputFormat: "PDF and replacement image", outputFormat: "PDF" },
  { executable: true, defaultOutputName: "resized-images.zip", selection: "multiple", id: "resize-images", name: "Resize images", description: "Adjust image dimensions.", category: "Image Utilities", icon: Maximize2, keywords: ["resize","images","photo"], supportedInput: ["jpg","jpeg","png","webp"], inputFormat: "Image files", outputFormat: "ZIP of images" },
  { executable: true, defaultOutputName: "compressed-images.zip", selection: "multiple", id: "compress-images", name: "Compress images", description: "Reduce image file sizes.", category: "Image Utilities", icon: Archive, keywords: ["compress","images","photo","reduce"], supportedInput: ["jpg","jpeg","png","webp"], inputFormat: "Image files", outputFormat: "ZIP of images" },
] as const satisfies readonly ToolDefinition[];

export const tools: readonly Tool[] = definitions.map(defineTool);

export function searchTools(query: string): Tool[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return tools.filter(tool => terms.every(term =>
    `${tool.name} ${tool.category} ${tool.keywords.join(" ")} ${tool.supportedInput.join(" ")} ${tool.inputFormat} ${tool.outputFormat} ${tool.description}`.toLowerCase().includes(term)
  ));
}




