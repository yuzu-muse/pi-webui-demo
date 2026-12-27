// AI Elements File Tree: a folder tree built from the changed paths returned
// by getGitDiff. Folders are Collapsibles, files are Buttons.

import { ChevronRightIcon, FileIcon, FolderIcon } from "lucide-react";
import { Button } from "../ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../ui/collapsible";

export type FileNode =
  | { type: "file"; name: string; path: string }
  | { type: "folder"; name: string; path: string; children: FileNode[] };

export function fileTree(paths: string[]): FileNode[] {
  const root: FileNode[] = [];
  for (const path of paths) {
    const parts = path.split("/");
    let level = root;
    let prefix = "";
    parts.forEach((part, index) => {
      prefix = prefix ? `${prefix}/${part}` : part;
      if (index === parts.length - 1) {
        level.push({ type: "file", name: part, path });
        return;
      }
      let folder = level.find(
        (node): node is Extract<FileNode, { type: "folder" }> =>
          node.type === "folder" && node.name === part,
      );
      if (!folder) {
        folder = { type: "folder", name: part, path: prefix, children: [] };
        level.push(folder);
      }
      level = folder.children;
    });
  }
  return root;
}

function Node({
  node,
  selected,
  onSelect,
}: {
  node: FileNode;
  selected: string | null;
  onSelect: (path: string) => void;
}) {
  if (node.type === "file") {
    return (
      <Button
        variant="ghost"
        size="sm"
        aria-current={selected === node.path ? "true" : undefined}
        onClick={() => onSelect(node.path)}
        className={`min-h-11 w-full justify-start font-normal sm:min-h-0 ${selected === node.path ? "bg-accent font-medium text-accent-foreground hover:bg-accent" : "text-foreground/80"}`}
      >
        <FileIcon />
        <span className="truncate font-mono text-small">{node.name}</span>
      </Button>
    );
  }
  return (
    <Collapsible defaultOpen>
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11 w-full justify-start font-normal sm:min-h-0"
          />
        }
      >
        <ChevronRightIcon className="transition-transform group-data-panel-open/button:rotate-90" />
        <FolderIcon />
        <span className="truncate text-small">{node.name}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="ml-4 flex flex-col">
          {node.children.map((child) => (
            <Node
              key={child.path}
              node={child}
              selected={selected}
              onSelect={onSelect}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function FileTree({
  paths,
  selected,
  onSelect,
}: {
  paths: string[];
  selected: string | null;
  onSelect: (path: string) => void;
}) {
  return (
    <div className="flex flex-col px-1">
      {fileTree(paths).map((node) => (
        <Node
          key={node.path}
          node={node}
          selected={selected}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
