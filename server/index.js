import { createApp } from './app.js';
import { createDeps } from './config.js';

const port = Number(process.env.PORT) || 3001;
createApp(createDeps()).listen(port, () => console.log(`API on http://localhost:${port}`));
