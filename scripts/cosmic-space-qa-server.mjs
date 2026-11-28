// Optional stable QA server while another agent edits the live Vite project.
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
const server=await createServer({
    configFile:fileURLToPath(new URL('../vite/config.dev.mjs',import.meta.url)),
    server:{port:8087,strictPort:true,hmr:false,watch:null}
});
await server.listen();
server.printUrls();
