import { afterEach, describe, expect, it, vi } from "vitest";
import { clearCustomApiKey, resolveAiConfig, setCustomApiKey } from "@/lib/ai-config";
import { streamChatCompletion } from "@lovable.dev/ai-gateway";
import { askGuide, checkPhoto } from "@/lib/ai.server";

vi.mock("@lovable.dev/ai-gateway", async (original) => ({ ...(await original<typeof import("@lovable.dev/ai-gateway")>()), streamChatCompletion: vi.fn() }));
const gateway = vi.mocked(streamChatCompletion);

/** Makes the built-in AI answer with this text, or fail when given an error. */
function builtinAnswers(answer: string | Error) {
  gateway.mockImplementation((async () => {
    if (answer instanceof Error) throw answer;
    return (async function* () { yield { choices: [{ delta: { content: answer } }] }; })();
  }) as never);
}

const image = "data:image/jpeg;base64,/9j/2Q==";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  gateway.mockReset();
  clearCustomApiKey();
});

describe("custom AI configuration", () => {
  it("uses built-in AI by default and never invents a missing custom key", () => {
    expect(resolveAiConfig({ provider: "builtin", model: "" })).toEqual({ provider: "builtin" });
    expect(resolveAiConfig({ provider: "openai", model: "chosen-model" })).toBeNull();
  });

  it("uses a key only for the provider it was entered for", () => {
    setCustomApiKey("openai", "test-key");
    expect(resolveAiConfig({ provider: "openai", model: "chosen-model" })).toEqual({ provider: "openai", model: "chosen-model", apiKey: "test-key" });
    expect(resolveAiConfig({ provider: "anthropic", model: "chosen-model" })).toBeNull();
  });
});

describe("custom AI providers", () => {
  it("sends the selected OpenAI model and reads the guide answer", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "Custom guide answer" } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "How many points?" }], "Points: 25", { provider: "openai", model: "chosen-openai-model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: "Custom guide answer" });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://api.openai.com/v1/chat/completions");
    const body = JSON.parse(String(call?.[1].body)) as { model: string };
    expect(body.model).toBe("chosen-openai-model");
  });

  it("checks a photo with Anthropic and parses a fenced JSON verdict", async () => {
    const verdict = { matches: true, confidence: 91, seen: "wire trap on a deck", reason: "The trap is clearly visible." };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: [{ type: "text", text: `\`\`\`json\n${JSON.stringify(verdict)}\n\`\`\`` }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await checkPhoto(image, "wire fish trap", { provider: "anthropic", model: "chosen-anthropic-model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: verdict });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    const body = JSON.parse(String(call?.[1].body)) as { model: string; messages: { content: { source?: { data: string } }[] }[] };
    expect(call?.[0]).toBe("https://api.anthropic.com/v1/messages");
    expect(body.model).toBe("chosen-anthropic-model");
    expect(body.messages[0]?.content[0]?.source?.data).toBe("/9j/2Q==");
  });

  it("uses the selected Gemini model in the request and reads its answer", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Gemini guide answer" }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "gemini", model: "chosen gemini/model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: "Gemini guide answer" });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://generativelanguage.googleapis.com/v1beta/models/chosen%20gemini%2Fmodel:generateContent");
  });

  it("supports OpenRouter's model IDs", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "OpenRouter answer" } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "openrouter", model: "vendor/chosen-model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: "OpenRouter answer" });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(String(call?.[1].body)) as { model: string };
    expect(body.model).toBe("vendor/chosen-model");
  });

  it("returns a safe key error without exposing the credential", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("no", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "openai", model: "chosen-model", apiKey: "test-key" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("rejected the API key");
      expect(result.error).not.toContain("test-key");
    }
  });
});

describe("built-in AI", () => {
  it("answers the guide with Gemini through the AI Gateway, without anyone's key", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "app-key");
    builtinAnswers("Built-in answer");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context");

    expect(result).toEqual({ ok: true, data: "Built-in answer" });
    expect(gateway.mock.calls[0]?.[0]).toMatchObject({ model: "google/gemini-3.8-flash" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks a photo with Gemini through the AI Gateway and sends the image", async () => {
    const verdict = { matches: true, confidence: 88, seen: "wire trap", reason: "Clear photo." };
    builtinAnswers(JSON.stringify(verdict));

    const result = await checkPhoto(image, "wire fish trap");

    expect(result).toEqual({ ok: true, data: verdict });
    expect(JSON.stringify(gateway.mock.calls[0]?.[0])).toContain(image);
  });

  it("falls back to the owner's OpenRouter key when the built-in AI cannot answer", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "app-key");
    builtinAnswers(new Error("out of credits"));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "Backup answer" } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context");

    expect(result).toEqual({ ok: true, data: "Backup answer" });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect((call?.[1].headers as Record<string, string>)["authorization"]).toBe("Bearer app-key");
  });

  it("still uses the visitor's own key when they chose one", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "Own answer" } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "openai", model: "chosen-model", apiKey: "visitor-key" });

    expect((fetchMock.mock.calls[0] as [string])[0]).toBe("https://api.openai.com/v1/chat/completions");
    expect(gateway).not.toHaveBeenCalled();
  });

  it("leaves the guide to the on-device answers when the built-in AI fails and no backup key is saved", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    builtinAnswers(new Error("down"));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context");

    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("checking a visitor's own key", () => {
  function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status });
  }

  it("picks a Gemini model the key can use when none is typed, then tests it", async () => {
    const { connectCustomAi } = await import("@/lib/custom-ai.server");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ models: [
        { name: "models/text-embedding-9", supportedGenerationMethods: ["embedContent"] },
        { name: "models/gemini-9-flash", supportedGenerationMethods: ["generateContent"] },
        { name: "models/gemini-9-pro", supportedGenerationMethods: ["generateContent"] },
      ] }))
      .mockResolvedValueOnce(json({ candidates: [{ content: { parts: [{ text: "OK" }] } }] }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await connectCustomAi("gemini", " test-key ", "");

    expect(result).toEqual({ ok: true, data: { model: "gemini-9-flash", models: ["gemini-9-pro", "gemini-9-flash"] } });
    expect((fetchMock.mock.calls[1] as [string])[0]).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-9-flash:generateContent");
  });

  it("refuses a model name the key does not have, without sending a message", async () => {
    const { connectCustomAi } = await import("@/lib/custom-ai.server");
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ models: [{ name: "models/gemini-9-flash", supportedGenerationMethods: ["generateContent"] }] }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await connectCustomAi("gemini", "test-key", "gemini-retired");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("gemini-9-flash");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("accepts a pasted 'models/' Gemini name", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ candidates: [{ content: { parts: [{ text: "Hi" }] } }] }));
    vi.stubGlobal("fetch", fetchMock);

    await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "gemini", model: " models/gemini-9-flash ", apiKey: "test-key" });

    expect((fetchMock.mock.calls[0] as [string])[0]).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-9-flash:generateContent");
  });

  it("reads Google's 400 for a bad key as a key problem and passes on the provider's reason without the key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ error: { message: "API key not valid: test-key" } }, 400));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "gemini", model: "gemini-9-flash", apiKey: "test-key" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("rejected the API key");
      expect(result.error).toContain("API key not valid");
      expect(result.error).not.toContain("test-key");
    }
  });
});
