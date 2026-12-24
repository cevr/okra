// Preloaded into the TypeScript reference: the registries' URLs go to the
// loopback fake, as okra-parity's rewrites do, and no other host is reached.
const origin = process.env.OKRA_PARITY_ORIGIN;
const rewrites: Array<[string, string]> = [
  ["https://registry.npmjs.org/", "/npm/"],
  ["https://pypi.org/", "/pypi/"],
  ["https://files.pythonhosted.org/", "/files/"],
  ["https://crates.io/", "/crates/"],
];
const real = globalThis.fetch;
const offline = (input: string | URL | Request, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : String(input);
  const found = rewrites.find(([from]) => url.startsWith(from));
  if (!origin || !found) return Promise.reject(new Error("the reference is offline"));
  return real(origin + found[1] + url.slice(found[0].length), init);
};
globalThis.fetch = Object.assign(offline, { preconnect: real.preconnect });
