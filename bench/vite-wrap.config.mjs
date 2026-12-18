// Runs a product's own Vite config from its bench worktree, adding only one thing: its node_modules is a link to the
// main checkout's, so Vite must be allowed to serve files from there (it refuses by default: 403). Nothing else changes.
//   GW_VITE_CONFIG=<product vite.config> GW_FS_ALLOW=<dir>[:<dir>] vite --config bench/vite-wrap.config.mjs
const mod = await import(process.env.GW_VITE_CONFIG);
const base = typeof mod.default === 'function' ? await mod.default({ command: 'serve', mode: 'development' }) : mod.default;
const allow = [...(base.server?.fs?.allow || [process.cwd()]), ...process.env.GW_FS_ALLOW.split(':')];
export default { ...base, root: process.cwd(), server: { ...base.server, fs: { ...base.server?.fs, allow } } };
