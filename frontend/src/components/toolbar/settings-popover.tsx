import {
  Alert,
  AlertDescription,
  Button,
  Field,
  FieldGroup,
  FieldLabel,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Switch,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
  focusRingClassName,
  plural,
} from "@oakestra/ui";
import { ChevronDownIcon, CircleHelpIcon, LockIcon, Settings2Icon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useSessionContext } from "@/hooks/session-context";
import { MAX_RETRIES, MIN_RETRIES } from "@/lib/constants";
import { usePlayground } from "@/playground/playground-context";

const clampRetries = (n: number) => Math.max(MIN_RETRIES, Math.min(MAX_RETRIES, n));

// Sits next to the label rather than inside it, so it stays readable and clickable when the
// field is locked and the label is dimmed.
function LabelWithHelp({ htmlFor, label, children }: { htmlFor: string; label: string; children: ReactNode }) {
  return (
    <div className="slagen:flex slagen:items-center slagen:gap-1.5">
      <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`About ${label}`}
            className={cn("slagen:rounded-full slagen:text-muted-foreground slagen:transition-colors slagen:hover:text-foreground", focusRingClassName)}
          >
            <CircleHelpIcon className="slagen:size-3.5" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent side="left" className="slagen:max-w-72">
          {children}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

/**
 * Options of the next session. They travel with its first message, so they lock once a session
 * exists, and the last ones chosen become the defaults (a preference of the user).
 */
export function SettingsPopover() {
  const { state, settingsLocked, setSettings } = useSessionContext();
  // The session controller sends the user's organization instead, so the field would only mislead.
  const { fixedCustomerId } = usePlayground();
  const { settings } = state;
  // Kept as text while typing so the field can be empty; clamped when it loses focus.
  const [retriesText, setRetriesText] = useState(String(settings.maxRetries));

  const commitRetries = () => {
    const parsed = parseInt(retriesText, 10);
    const next = clampRetries(Number.isFinite(parsed) ? parsed : settings.maxRetries);
    setRetriesText(String(next));
    setSettings({ ...settings, maxRetries: next });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm">
          {settingsLocked ? <LockIcon aria-label="Locked" /> : <Settings2Icon aria-hidden />}
          Settings
          <span className="slagen:hidden slagen:font-normal slagen:text-muted-foreground slagen:sm:inline">
            {plural(settings.maxRetries, "attempt")}
          </span>
          <ChevronDownIcon aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="slagen:flex slagen:w-80 slagen:flex-col slagen:gap-4"
        // By default the first focusable element gets focus on open. That is the first help icon,
        // and focus opens its tooltip as if it were hovered. Focusing the content itself (Radix
        // makes it tabIndex -1) keeps keyboard users inside the popover without that.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        <FieldGroup className="slagen:gap-4">
          <Field data-disabled={settingsLocked} className="slagen:gap-1.5">
            <LabelWithHelp htmlFor="setting-retries" label="Attempts per round">
              {`How many tries the model gets per message (${MIN_RETRIES} to ${MAX_RETRIES}). When a draft fails validation, the errors go back to the model and it tries again. More attempts help weaker models get there but make a round take longer.`}
            </LabelWithHelp>
            <Input
              id="setting-retries"
              type="number"
              min={MIN_RETRIES}
              max={MAX_RETRIES}
              step={1}
              value={retriesText}
              disabled={settingsLocked}
              onChange={(e) => setRetriesText(e.target.value)}
              onBlur={commitRetries}
            />
          </Field>
          {fixedCustomerId === null && (
            <Field data-disabled={settingsLocked} className="slagen:gap-1.5">
              <LabelWithHelp htmlFor="setting-customer" label="Customer ID">
                The Oakestra customer ID written into the SLA&apos;s customerID field. Leave it empty to use Admin,
                or to keep the ID of an uploaded SLA.
              </LabelWithHelp>
              <Input
                id="setting-customer"
                type="text"
                value={settings.customerId}
                placeholder="Admin, or the uploaded SLA's own"
                disabled={settingsLocked}
                onChange={(e) => setSettings({ ...settings, customerId: e.target.value })}
              />
            </Field>
          )}
          <Field orientation="horizontal" data-disabled={settingsLocked} className="slagen:gap-2">
            <Switch
              id="setting-images"
              checked={settings.checkImages}
              disabled={settingsLocked}
              onCheckedChange={(checked) => setSettings({ ...settings, checkImages: checked })}
            />
            <LabelWithHelp htmlFor="setting-images" label="Check that images exist">
              Looks up every container image in its registry. A missing image the model picked counts as a
              validation error and is retried. One you named yourself is kept but raised as a question, since
              it may be private. Turn it off if the server can&apos;t reach the registries.
            </LabelWithHelp>
          </Field>
        </FieldGroup>
        {settingsLocked && (
          <Alert variant="warning" role="status">
            <LockIcon aria-hidden />
            <AlertDescription>These are fixed for the current session. Start a new session to change them.</AlertDescription>
          </Alert>
        )}
      </PopoverContent>
    </Popover>
  );
}
