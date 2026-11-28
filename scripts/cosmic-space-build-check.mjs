// Check production compilation without modifying another agent's dist output.
import {build} from 'vite';
import {fileURLToPath} from 'node:url';
await build({
    configFile:fileURLToPath(new URL('../vite/config.prod.mjs',import.meta.url)),
    build:{write:false}
});
