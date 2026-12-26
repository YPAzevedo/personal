import { serve } from 'bun';

// --debug serves the page with the debug menu
const { default: page } = process.argv.includes('--debug')
  ? await import('./debug/index.html')
  : await import('./index.html');

const server = serve({
  routes: { '/*': page },
  development: process.env.NODE_ENV !== 'production' && { hmr: true, console: true },
});

console.log(`🚀 Server running at ${server.url}`);
