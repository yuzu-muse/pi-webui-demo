// Full settings page. It replaces the chat, it is not a dialog or drawer.
// Every Pi settings key stays editable, including unknown keys from disk.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../api";
import { PanelHeader } from "../components/chat/PanelHeader";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "../components/ui/field";
import { Input } from "../components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Skeleton } from "../components/ui/skeleton";
import { Spinner } from "../components/ui/spinner";
import { Switch } from "../components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../components/ui/tabs";
import { Textarea } from "../components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/toggle-group";
import {
  CACHE,
  invalidateKeys,
  keysForSettingsSave,
  queryKeys,
} from "../lib/query-cache";
import type { Json } from "../lib/session";
import { str, THINKING_LEVELS } from "../lib/session";

type FieldKind = "text" | "number" | "toggle" | "select" | "array" | "json";
type FieldDef = {
  key: string;
  kind: FieldKind;
  options?: string[];
  hint?: string;
};

const FIELDS: FieldDef[] = [
  { key: "defaultProvider", kind: "text" },
  { key: "defaultModel", kind: "text" },
  {
    key: "defaultThinkingLevel",
    kind: "select",
    options: [...THINKING_LEVELS],
  },
  { key: "transport", kind: "select", options: ["auto", "sse", "websocket"] },
  {
    key: "sessionShareDestination",
    kind: "select",
    options: ["auto", "radius", "none"],
  },
  { key: "steeringMode", kind: "select", options: ["one-at-a-time", "all"] },
  { key: "followUpMode", kind: "select", options: ["one-at-a-time", "all"] },
  { key: "theme", kind: "text" },
  { key: "hideThinkingBlock", kind: "toggle" },
  { key: "showCacheMissNotices", kind: "toggle" },
  { key: "externalEditor", kind: "text" },
  { key: "shellPath", kind: "text" },
  { key: "shellCommandPrefix", kind: "text" },
  {
    key: "defaultProjectTrust",
    kind: "select",
    options: ["ask", "always", "never"],
  },
  { key: "collapseChangelog", kind: "toggle" },
  { key: "enableInstallTelemetry", kind: "toggle" },
  { key: "enableAnalytics", kind: "toggle" },
  { key: "trackingId", kind: "text" },
  { key: "enableSkillCommands", kind: "toggle" },
  { key: "showHardwareCursor", kind: "toggle" },
  { key: "fullscreenCopyOnSelect", kind: "toggle" },
  { key: "editorPaddingX", kind: "number" },
  { key: "outputPad", kind: "number" },
  { key: "autocompleteMaxVisible", kind: "number" },
  { key: "httpProxy", kind: "text" },
  { key: "httpIdleTimeoutMs", kind: "number" },
  { key: "websocketConnectTimeoutMs", kind: "number" },
  { key: "cacheWarming", kind: "select", options: ["off", "idle", "full"] },
  {
    key: "doubleEscapeAction",
    kind: "select",
    options: ["tree", "fold", "none"],
  },
  {
    key: "treeFilterMode",
    kind: "select",
    options: ["default", "user-only", "all"],
  },
  { key: "tuiMode", kind: "select", options: ["fullscreen", "regular"] },
  { key: "sessionDir", kind: "text" },
  { key: "lastChangelogVersion", kind: "text" },
  {
    key: "enabledModels",
    kind: "array",
    hint: "One pattern per line, for example opencode-go/*",
  },
  {
    key: "defaultTools",
    kind: "array",
    hint: "One tool per line; +name adds to the inherited set",
  },
  { key: "packages", kind: "array" },
  { key: "extensions", kind: "array" },
  { key: "skills", kind: "array" },
  { key: "prompts", kind: "array" },
  { key: "themes", kind: "array" },
  { key: "npmCommand", kind: "array" },
  { key: "selfUpdateCommand", kind: "array" },
  {
    key: "compaction",
    kind: "json",
    hint: "Includes enabled, reserveTokens, keepRecentTokens and modelOverrides",
  },
  {
    key: "retry",
    kind: "json",
    hint: "Agent retry and provider retry settings",
  },
  { key: "branchSummary", kind: "json" },
  { key: "terminal", kind: "json" },
  { key: "images", kind: "json" },
  { key: "markdown", kind: "json" },
  { key: "warnings", kind: "json" },
  { key: "codemode", kind: "json" },
  {
    key: "modelThinkingLevels",
    kind: "json",
    hint: "Keyed by provider/modelId",
  },
  { key: "thinkingBudgets", kind: "json" },
  { key: "extensionChangelogVersions", kind: "json" },
];

const GROUPS = {
  models: [
    "defaultProvider",
    "defaultModel",
    "defaultThinkingLevel",
    "enabledModels",
    "modelThinkingLevels",
    "thinkingBudgets",
    "transport",
    "theme",
  ],
  tools: [
    "defaultTools",
    "defaultProjectTrust",
    "extensions",
    "skills",
    "prompts",
    "packages",
    "npmCommand",
    "selfUpdateCommand",
    "enableSkillCommands",
  ],
  compaction: [
    "compaction",
    "retry",
    "branchSummary",
    "cacheWarming",
    "sessionDir",
    "doubleEscapeAction",
    "treeFilterMode",
  ],
  sessions: [
    "steeringMode",
    "followUpMode",
    "sessionShareDestination",
    "hideThinkingBlock",
    "showCacheMissNotices",
    "collapseChangelog",
    "enableInstallTelemetry",
    "enableAnalytics",
    "trackingId",
    "showHardwareCursor",
    "fullscreenCopyOnSelect",
    "externalEditor",
    "shellPath",
    "shellCommandPrefix",
    "editorPaddingX",
    "outputPad",
    "autocompleteMaxVisible",
    "httpProxy",
    "httpIdleTimeoutMs",
    "websocketConnectTimeoutMs",
    "tuiMode",
    "lastChangelogVersion",
    "terminal",
    "images",
    "markdown",
    "warnings",
    "codemode",
    "extensionChangelogVersions",
  ],
} as const;

function SettingRow({
  def,
  value,
  overridden,
  onSave,
}: {
  def: FieldDef;
  value: unknown;
  overridden: boolean;
  onSave: (key: string, value: unknown) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState(false);
  const textValue =
    draft ??
    (def.kind === "array"
      ? Array.isArray(value)
        ? (value as unknown[]).map(String).join("\n")
        : ""
      : def.kind === "json"
        ? JSON.stringify(value ?? {}, null, 2)
        : def.kind === "number"
          ? String(value ?? "")
          : str(value));

  const commit = () => {
    if (draft === null) return;
    if (def.kind === "array") {
      setDraft(null);
      onSave(
        def.key,
        draft
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
      );
    } else if (def.kind === "number") {
      setDraft(null);
      onSave(def.key, draft === "" ? undefined : Number(draft));
    } else if (def.kind === "json") {
      try {
        const parsed = JSON.parse(draft) as unknown;
        setJsonError(false);
        setDraft(null);
        onSave(def.key, parsed);
      } catch {
        // Keep the draft and say so; never silently drop an edit.
        setJsonError(true);
      }
    } else {
      setDraft(null);
      onSave(def.key, draft);
    }
  };

  const id = `setting-${def.key}`;
  return (
    <Field className="gap-1.5 border-b border-border/70 py-3.5 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <FieldLabel htmlFor={id} className="font-mono text-small">
          {def.key}
        </FieldLabel>
        {overridden && <Badge variant="secondary">Overridden</Badge>}
      </div>
      {def.hint && (
        <FieldDescription className="text-caption">{def.hint}</FieldDescription>
      )}
      {def.kind === "toggle" ? (
        <Switch
          id={id}
          aria-label={def.key}
          checked={value === true}
          onCheckedChange={(checked) => onSave(def.key, checked)}
          className="mt-1"
        />
      ) : def.kind === "select" ? (
        <Select
          value={str(value) || undefined}
          onValueChange={(next) => onSave(def.key, next)}
          items={(def.options ?? []).map((option) => ({
            label: option,
            value: option,
          }))}
        >
          <SelectTrigger
            id={id}
            aria-label={def.key}
            className="mt-1 min-h-11 w-full max-w-64"
          >
            <SelectValue placeholder="(unset)" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {(def.options ?? []).map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      ) : def.kind === "array" || def.kind === "json" ? (
        <Textarea
          id={id}
          aria-label={def.key}
          value={textValue}
          rows={def.kind === "json" ? 5 : 3}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          className="font-mono text-caption"
        />
      ) : (
        <Input
          id={id}
          aria-label={def.key}
          type={def.kind === "number" ? "number" : "text"}
          value={textValue}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          className="min-h-11 max-w-96"
        />
      )}
      {jsonError && (
        <p className="text-caption text-destructive">
          Invalid JSON, so this was not saved. Fix it and click away to try
          again.
        </p>
      )}
    </Field>
  );
}

export function SettingsView({
  cwd,
  onBack,
  notice,
}: {
  cwd: string;
  onBack: () => void;
  notice: (message: string) => void;
}) {
  const [scope, setScope] = useState<"global" | "project">("global");
  const [raw, setRaw] = useState<string | null>(null);
  // a scope or project change must discard the raw draft
  useEffect(() => {
    setRaw(null);
  }, [scope, cwd]);
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: queryKeys.settings(cwd),
    queryFn: () => api.getSettings({ cwd }),
    ...CACHE.settings,
  });
  const save = useMutation({
    mutationFn: (patch: Json) => api.saveSettings({ cwd, scope, patch }),
    onSuccess: () => {
      notice("Settings saved.");
      void invalidateKeys(queryClient, keysForSettingsSave());
    },
    onError: (error: Error) => notice(error.message),
  });

  const current =
    (scope === "global" ? settings.data?.global : settings.data?.project) ?? {};
  const other =
    (scope === "global" ? settings.data?.project : settings.data?.global) ?? {};
  const known = new Set(FIELDS.map((field) => field.key));
  const extras = Object.keys(current).filter(
    (key) => !known.has(key) && key !== "$schema",
  );
  const all = [
    ...FIELDS,
    ...extras.map((key) => ({ key, kind: "json" as const })),
  ];
  const fieldsFor = (keys: readonly string[]) => {
    const wanted = new Set(keys);
    return all.filter((field) => wanted.has(field.key));
  };

  const rows = (fields: FieldDef[]) => (
    <FieldGroup>
      {fields.map((field) => (
        <SettingRow
          key={`${scope}-${field.key}`}
          def={field}
          value={current[field.key]}
          overridden={Object.hasOwn(other, field.key)}
          onSave={(key, value) => {
            if (value !== undefined)
              void save.mutateAsync({ [key]: value }).catch(() => {});
          }}
        />
      ))}
    </FieldGroup>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Settings" onBack={onBack}>
        <ToggleGroup
          value={[scope]}
          onValueChange={(value) =>
            setScope((value[0] as "global" | "project") ?? "global")
          }
        >
          <ToggleGroupItem
            value="global"
            className="min-h-11 px-4 text-small lg:min-h-8"
          >
            Global
          </ToggleGroupItem>
          <ToggleGroupItem
            value="project"
            className="min-h-11 px-4 text-small lg:min-h-8"
          >
            Project
          </ToggleGroupItem>
        </ToggleGroup>
      </PanelHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-3xl">
          {settings.isPending && (
            <div
              className="flex flex-col gap-3"
              role="status"
              aria-label="Loading settings"
            >
              <Skeleton className="h-11 w-full max-w-md motion-reduce:animate-none" />
              {Array.from({ length: 4 }, (_, index) => (
                // fixed placeholder rows
                <Skeleton
                  key={index}
                  className="h-16 w-full motion-reduce:animate-none"
                />
              ))}
            </div>
          )}
          {settings.error && (
            <p className="text-body text-destructive">
              {settings.error.message}
            </p>
          )}
          {settings.data && (
            <Tabs defaultValue="models">
              {/* The golden pins the strip to h-8; the phone needs 44px targets,
                  so the strip grows to one row that scrolls sideways instead of
                  wrapping into a tall block. */}
              <TabsList
                className="w-full flex-nowrap justify-start gap-1 overflow-x-auto no-scrollbar sm:w-fit"
                style={{ height: "2.75rem" }}
              >
                <TabsTrigger
                  value="models"
                  className="min-h-11 flex-none px-3 text-small lg:min-h-7 lg:px-2.5"
                >
                  Models
                </TabsTrigger>
                <TabsTrigger
                  value="tools"
                  className="min-h-11 flex-none px-3 text-small lg:min-h-7 lg:px-2.5"
                >
                  Tools
                </TabsTrigger>
                <TabsTrigger
                  value="compaction"
                  className="min-h-11 flex-none px-3 text-small lg:min-h-7 lg:px-2.5"
                >
                  Compaction
                </TabsTrigger>
                <TabsTrigger
                  value="sessions"
                  className="min-h-11 flex-none px-3 text-small lg:min-h-7 lg:px-2.5"
                >
                  Sessions
                </TabsTrigger>
                <TabsTrigger
                  value="raw"
                  className="min-h-11 flex-none px-3 text-small lg:min-h-7 lg:px-2.5"
                >
                  Raw JSON
                </TabsTrigger>
              </TabsList>
              <TabsContent value="models">
                {rows(fieldsFor(GROUPS.models))}
              </TabsContent>
              <TabsContent value="tools">
                {rows(fieldsFor(GROUPS.tools))}
              </TabsContent>
              <TabsContent value="compaction">
                {rows(fieldsFor(GROUPS.compaction))}
              </TabsContent>
              <TabsContent value="sessions">
                {rows(fieldsFor(GROUPS.sessions))}
              </TabsContent>
              <TabsContent value="raw" className="flex flex-col gap-3 py-3">
                <p className="text-small text-muted-foreground">
                  Saving merges these keys and preserves anything the backend
                  keeps.
                </p>
                <Textarea
                  value={raw ?? JSON.stringify(current, null, 2)}
                  onChange={(event) => setRaw(event.target.value)}
                  rows={18}
                  className="font-mono text-caption"
                  aria-label="Raw settings JSON"
                />
                <Button
                  onClick={() => {
                    try {
                      void save
                        .mutateAsync(JSON.parse(raw ?? "{}") as Json)
                        .catch(() => {});
                    } catch {
                      notice("That is not valid JSON yet.");
                    }
                  }}
                  disabled={raw === null || save.isPending}
                  className="min-h-11 lg:min-h-9"
                >
                  {save.isPending && <Spinner data-icon="inline-start" />}
                  Save raw JSON
                </Button>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}
