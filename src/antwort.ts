// Tool results shared by the core server and the extension point.
export const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
export const fehler = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

// Runs a tool body and turns any thrown error into a tool error the model can read.
export async function sicher(f: () => Promise<string> | string) {
  try { return text(await f()); } catch (e) { return fehler(e instanceof Error ? e.message : String(e)); }
}
