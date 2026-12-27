import { AlertTriangleIcon, RotateCwIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Button } from "../ui/button";

export function ErrorState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-3">
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription className="text-body">{body}</AlertDescription>
        </Alert>
        <Button onClick={onAction} className="min-h-11">
          <RotateCwIcon data-icon="inline-start" /> {actionLabel}
        </Button>
      </div>
    </div>
  );
}
