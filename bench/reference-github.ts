// Preloaded into the TypeScript okra: GitHub's URLs go to the bench's loopback fake, as okra-parity's
// rewrites do, and no other host is reached.
const origin = process.env.OKRA_PARITY_ORIGIN;
const rewrites: [string, string][] = [
  ["https://api.github.com/", "/api/"],
  ["https://raw.githubusercontent.com/", "/raw/"],
];
const real = globalThis.fetch;
const offline = (input: string | URL | Request, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : String(input);
  const found = rewrites.find(([from]) => url.startsWith(from));
  if (!origin || !found) return Promise.reject(new Error("the reference is offline"));
  return real(origin + found[1] + url.slice(found[0].length), init);
};
globalThis.fetch = Object.assign(offline, { preconnect: real.preconnect });
