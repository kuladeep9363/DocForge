import type { RefObject } from "react";

type Props = {
  inputRef: RefObject<HTMLInputElement | null>;
  accept: string;
  multiple: boolean;
  onFiles: (files: File[]) => void;
  folder?: boolean;
};

export function FilePicker({ inputRef, accept, multiple, onFiles, folder = false }: Props) {
  return <input ref={inputRef} type="file" accept={accept} multiple={multiple} hidden {...(folder ? { webkitdirectory: "" } : {})}
    onChange={event => {
      const files = Array.from(event.currentTarget.files ?? []);
      event.currentTarget.value = "";
      if (files.length) {
        const extensions = accept.split(",").map(value => value.toLowerCase());
        const matching = folder ? files.filter(file => extensions.some(extension => file.name.toLowerCase().endsWith(extension))) : files;
        onFiles(matching.length ? matching : files);
      }
    }}/>;
}

