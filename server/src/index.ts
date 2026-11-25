import { createApp } from './app';
import { fromEnv } from './serverConfig';

// Logging only: errors are handled per message, this is not the error-handling mechanism.
process.on('uncaughtException', err => console.error('uncaughtException:', err));
process.on('unhandledRejection', err => console.error('unhandledRejection:', err));

const { port, cfg, scfg } = fromEnv(process.env);
const app = await createApp({ cfg, scfg, port });
console.log(`snake server listening on ${app.port}`);
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => { void app.close().then(() => process.exit(0)); });
