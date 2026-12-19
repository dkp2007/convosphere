export type SupabaseFunctionReference = {
  readonly module: string;
  readonly name: string;
  readonly path: string;
};

function createApiProxy(parts: string[] = []): unknown {
  return new Proxy(
    {},
    {
      get(_target, property) {
        if (typeof property !== "string") {
          return undefined;
        }
        const nextParts = [...parts, property];
        if (nextParts.length >= 2) {
          return {
            module: nextParts.slice(0, -1).join("."),
            name: nextParts[nextParts.length - 1],
            path: nextParts.join("."),
          } satisfies SupabaseFunctionReference;
        }
        return createApiProxy(nextParts);
      },
    }
  );
}

export const api = createApiProxy() as Record<string, Record<string, SupabaseFunctionReference>>;
