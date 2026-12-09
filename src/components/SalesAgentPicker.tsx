import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSalesAgentOptions } from "@/hooks/useSalesAgentOptions";

export function SalesAgentPicker({
  value,
  userId,
  disabled,
  onChange,
}: {
  value: string;
  userId: string | null;
  disabled?: boolean;
  onChange: (name: string, userId: string | null) => void;
}) {
  const { user, role } = useAuth();
  const options = useSalesAgentOptions();
  const currentAgent = (options.data ?? []).find((agent) => agent.id === user?.id) ?? null;
  const resolvedRole = currentAgent?.role ?? role ?? null;
  const resolvedName = currentAgent?.name || value || user?.email || "";

  useEffect(() => {
    if (disabled || !currentAgent) return;
    if (userId !== currentAgent.id || value !== currentAgent.name) {
      onChange(currentAgent.name, currentAgent.id);
    }
  }, [currentAgent, disabled, onChange, userId, value]);

  return (
    <div
      aria-label="Assigned account signer"
      className="flex min-h-10 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm"
    >
      <span className="min-w-0 truncate font-medium">
        {resolvedName || (options.isLoading ? "Loading account..." : "Signed-in account")}
      </span>
      {resolvedRole ? (
        <span className="shrink-0 rounded-full border bg-background px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {resolvedRole}
        </span>
      ) : null}
    </div>
  );
}
