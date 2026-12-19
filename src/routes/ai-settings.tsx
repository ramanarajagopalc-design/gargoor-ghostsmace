import { createFileRoute } from "@tanstack/react-router";
import { Bot, CheckCircle2, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { SubPage } from "@/components/app/SubPage";
import { Field, bigBtn, inputCls } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { DEFAULT_AI_SETTINGS, clearCustomApiKey, currentCustomApiKey, hasCustomApiKey, setCustomApiKey } from "@/lib/ai-config";
import { connectAi } from "@/lib/ai.functions";
import { setState, useStore } from "@/lib/store";
import type { AiProvider, CustomAiProvider } from "@/lib/types";

export const Route = createFileRoute("/ai-settings")({
  head: () => ({
    meta: [
      { title: "AI model & API key — Gargoor Ghosts" },
      { name: "description", content: "Choose built-in AI or your own provider, model and API key for photo checks, Ghost Guide and WhatsApp." },
      { property: "og:title", content: "AI model & API key — Gargoor Ghosts" },
      { property: "og:description", content: "Choose the AI used for photo checks, Ghost Guide and WhatsApp." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AiSettingsPage,
});

const PROVIDERS: { id: CustomAiProvider; name: string }[] = [
  { id: "openai", name: "OpenAI" },
  { id: "anthropic", name: "Anthropic" },
  { id: "gemini", name: "Google Gemini" },
  { id: "openrouter", name: "OpenRouter" },
];

function AiSettingsPage() {
  const s = useStore();
  const [provider, setProvider] = useState<AiProvider>(s.ai.provider);
  const [model, setModel] = useState(s.ai.model);
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const connect = useServerFn(connectAi);
  const [apiKey, setApiKey] = useState("");
  const [keyReady, setKeyReady] = useState(() => s.ai.provider !== "builtin" && hasCustomApiKey(s.ai.provider));
  const [error, setError] = useState("");
  const selected = PROVIDERS.find((p) => p.id === provider);

  function chooseProvider(value: AiProvider) {
    setProvider(value);
    setError("");
    setApiKey("");
    setKeyReady(value !== "builtin" && hasCustomApiKey(value));
    setModels([]);
    setModel(value !== "builtin" && value === s.ai.provider ? s.ai.model : "");
  }

  async function save() {
    if (provider === "builtin") {
      clearCustomApiKey();
      setApiKey("");
      setKeyReady(false);
      setState((x) => ({ ...x, ai: { ...DEFAULT_AI_SETTINGS } }));
      toast.success("Built-in AI selected");
      return;
    }
    const key = apiKey.trim() || currentCustomApiKey(provider);
    if (!key) {
      setError("Enter your API key to use a custom AI provider.");
      return;
    }
    // The key and model are tried with the provider first, so a wrong model name is caught here and not mid-report.
    setBusy(true);
    setError("");
    try {
      const r = await connect({ data: { provider, model: model.trim(), apiKey: key } });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setCustomApiKey(provider, key);
      setModels(r.data.models);
      setModel(r.data.model);
      setState((x) => ({ ...x, ai: { provider, model: r.data.model } }));
      setApiKey("");
      setKeyReady(true);
      toast.success("Key works. Custom AI saved", { description: `Using ${r.data.model} for photo checks, Ghost Guide and WhatsApp.` });
    } catch {
      setError("The key could not be checked just now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function removeKey() {
    clearCustomApiKey();
    setProvider("builtin");
    setApiKey("");
    setKeyReady(false);
    setState((x) => ({ ...x, ai: { ...DEFAULT_AI_SETTINGS } }));
    toast("Custom key removed", { description: "Built-in AI is selected again." });
  }

  return (
    <SubPage title="AI model & API key" intro="Choose what answers Ghost Guide, the WhatsApp preview and photo checks.">
      <div className="mb-4 flex items-start gap-3 rounded-3xl bg-sea-soft p-4 text-sm">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-sea" />
        <p><b>Built-in AI is on by default:</b> Ghost Guide, the WhatsApp preview and photo checks use the app's own AI, with no key needed. With no signal, Ghost Guide answers from the guide saved on your phone. You can use your own provider and key instead.</p>
      </div>

      <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="AI source">
          <select className={inputCls} aria-label="AI source" data-testid="ai-provider" value={provider} onChange={(e) => chooseProvider(e.target.value as AiProvider)}>
            <option value="builtin">Built-in AI (no key needed)</option>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name} — my API key</option>)}
          </select>
        </Field>

        {provider !== "builtin" && selected ? (
          <>
            <Field label="Model name (optional)" hint={models.length ? "Pick any model from the list your key can use. Photo checks need one that reads images." : "Leave blank and we pick a model your key can use. Or type an exact model ID."}>
              <input className={inputCls} aria-label="Model name" data-testid="ai-model" list="ai-model-suggestions" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Picked automatically" maxLength={120} />
              <datalist id="ai-model-suggestions">{models.map((name) => <option key={name} value={name} />)}</datalist>
            </Field>
            <Field label={`${selected.name} API key`} error={error} hint={keyReady ? "A key is already entered for this tab. Leave blank to keep it." : "Your key is used only for AI requests in this tab."}>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-4 left-4 size-4 text-muted-foreground" />
                <input className={`${inputCls} pl-11`} aria-label={`${selected.name} API key`} data-testid="ai-key" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={keyReady ? "••••••••••••" : "Paste your API key"} maxLength={500} />
              </div>
            </Field>
            {keyReady ? <p className="flex items-center gap-2 text-sm font-semibold text-palm" role="status"><CheckCircle2 className="size-4" /> Key ready for this tab</p> : null}
          </>
        ) : error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}

        <Button type="submit" className={bigBtn} disabled={busy}><Bot /> {busy ? "Checking your key…" : provider === "builtin" ? "Save AI settings" : "Check key and save"}</Button>
      </form>

      <div className="mt-5 rounded-3xl border bg-card p-4 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 font-semibold text-foreground"><ShieldCheck className="size-4 text-palm" /> Key privacy</p>
        <p className="mt-2">The key is never written into your saved app data. It stays in this tab's memory only, so you will need to enter it again after a refresh or when you open a new tab.</p>
      </div>

      {s.ai.provider !== "builtin" || keyReady ? (
        <Button type="button" variant="secondary" className="mt-4 w-full rounded-full" onClick={removeKey}>Remove custom key and use built-in AI</Button>
      ) : null}
    </SubPage>
  );
}
