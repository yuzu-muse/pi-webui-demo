// AI Elements Confirmation: an Item with Deny and Approve actions. Used for
// tool prompts and for the git revert decision in the full Diff view.

import { ShieldCheckIcon } from "lucide-react";
import { Button } from "../ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "../ui/item";

export function Confirmation({
  title,
  description,
  approveLabel = "Approve",
  denyLabel = "Deny",
  onApprove,
  onDeny,
}: {
  title: string;
  description?: string;
  approveLabel?: string;
  denyLabel?: string;
  onApprove: () => void;
  onDeny: () => void;
}) {
  return (
    <Item variant="outline" size="sm">
      <ItemMedia variant="icon">
        <ShieldCheckIcon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle className="font-mono text-small">{title}</ItemTitle>
        {description && (
          <ItemDescription className="text-small">
            {description}
          </ItemDescription>
        )}
      </ItemContent>
      <ItemActions>
        <Button
          size="sm"
          variant="outline"
          className="min-h-11 lg:min-h-0"
          onClick={onDeny}
        >
          {denyLabel}
        </Button>
        <Button size="sm" className="min-h-11 lg:min-h-0" onClick={onApprove}>
          {approveLabel}
        </Button>
      </ItemActions>
    </Item>
  );
}
