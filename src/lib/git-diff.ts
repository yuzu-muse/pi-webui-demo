export function patchFor(path: string, patch: string): string {
  const sections = patch
    .split(/^diff --git /m)
    .map((section) =>
      section.startsWith("a/") ? `diff --git ${section}` : section,
    );

  return (
    sections.find((section) => {
      const targetHeader = /^\+\+\+ (.*)$/m.exec(section)?.[1];
      const sourceHeader = /^--- (.*)$/m.exec(section)?.[1];
      const target = targetHeader?.startsWith("b/")
        ? targetHeader.slice(2)
        : targetHeader;
      const source = sourceHeader?.startsWith("a/")
        ? sourceHeader.slice(2)
        : sourceHeader;
      return target === path || (target === "/dev/null" && source === path);
    }) ?? ""
  );
}
