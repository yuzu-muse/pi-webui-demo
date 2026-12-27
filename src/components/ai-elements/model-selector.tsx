// AI Elements Model Selector: two dropdown menus, one per provider group and
// one for the thinking level. Both call real Pi actions through the parent.

import { ChevronDownIcon } from "lucide-react";
import type { Model, ThinkingLevel } from "../../lib/session";
import { str, THINKING_LEVELS } from "../../lib/session";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { InputGroupButton } from "../ui/input-group";

export type ModelGroups = [string, Model[]][];

export function ModelSelector({
  groups,
  value,
  thinking,
  thinkingDisabled = false,
  modelsStale = false,
  onModel,
  onThinking,
  compact = false,
}: {
  groups: ModelGroups;
  value: string;
  thinking: ThinkingLevel;
  thinkingDisabled?: boolean;
  modelsStale?: boolean;
  onModel: (provider: string, modelId: string) => void;
  onThinking: (level: ThinkingLevel) => void;
  compact?: boolean;
}) {
  const current = groups
    .flatMap(([, models]) => models)
    .find((model) => `${str(model.provider)}/${str(model.id)}` === value);
  const modelLabel = str(
    current?.name,
    str(current?.id, value.split("/").at(-1) ?? "Model"),
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <InputGroupButton
              size="sm"
              variant="secondary"
              aria-label={`Model: ${modelLabel}`}
              className="min-h-12 min-w-0 max-w-35 gap-1 rounded-none px-3 text-small sm:max-w-44 sm:min-h-8"
            />
          }
        >
          <span className="truncate">{modelLabel}</span>
          <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side={compact ? "top" : "bottom"}
          className="max-h-72 w-60 overflow-y-auto"
        >
          {modelsStale && (
            <div className="text-muted-foreground px-2 pt-2 text-small">
              Saved model list. Live refresh unavailable.
            </div>
          )}
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next) => {
              const [provider, ...rest] = next.split("/");
              if (provider) onModel(provider, rest.join("/"));
            }}
          >
            {groups.map(([provider, models], index) => (
              <DropdownMenuGroup key={provider}>
                {index > 0 && <DropdownMenuSeparator />}
                <DropdownMenuLabel>{provider}</DropdownMenuLabel>
                {models.map((model) => (
                  <DropdownMenuRadioItem
                    key={`${provider}/${str(model.id)}`}
                    value={`${provider}/${str(model.id)}`}
                  >
                    <span className="truncate font-mono text-small">
                      {str(model.name, str(model.id))}
                    </span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuGroup>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <InputGroupButton
              size="sm"
              variant="secondary"
              aria-label={`Thinking: ${thinking}`}
              disabled={thinkingDisabled}
              className="min-h-12 gap-1 rounded-none px-2.5 text-small sm:min-h-8 sm:px-3"
            />
          }
        >
          <span className="capitalize">{thinking}</span>
          <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side={compact ? "top" : "bottom"}
          className="w-40"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>Thinking</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={thinking}
              onValueChange={(level) => onThinking(level as ThinkingLevel)}
            >
              {THINKING_LEVELS.map((level) => (
                <DropdownMenuRadioItem key={level} value={level}>
                  <span className="capitalize">{level}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
