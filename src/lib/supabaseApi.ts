export type SupabaseFunctionReference = {
  readonly module: string;
  readonly name: string;
  readonly path: string;
};

const proxyCache = new Map<string, unknown>();

function createApiProxy(parts: string[] = []): unknown {
  const proxyKey = `proxy:${parts.join(".")}`;
  const cachedProxy = proxyCache.get(proxyKey);
  if (cachedProxy) return cachedProxy;

  const proxy = new Proxy(
    {},
    {
      get(_target, property) {
        if (typeof property !== "string") {
          return undefined;
        }
        const nextParts = [...parts, property];
        if (nextParts.length >= 2) {
          const referenceKey = `reference:${nextParts.join(".")}`;
          const cachedReference = proxyCache.get(referenceKey);
          if (cachedReference) return cachedReference;
          const reference = Object.freeze({
            module: nextParts.slice(0, -1).join("."),
            name: nextParts[nextParts.length - 1],
            path: nextParts.join("."),
          } satisfies SupabaseFunctionReference);
          proxyCache.set(referenceKey, reference);
          return reference;
        }
        return createApiProxy(nextParts);
      },
    }
  );
  proxyCache.set(proxyKey, proxy);
  return proxy;
}

export const api = createApiProxy() as Record<string, Record<string, SupabaseFunctionReference>>;
