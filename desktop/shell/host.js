// Runs the game server from the folder it is given. Windows has no SIGTERM, so the window asks for the server's save-and-stop this way.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
process.parentPort.on('message', e => { if (e.data === 'quit') process.emit('SIGTERM'); else process.emit('window', e.data); });
await import(pathToFileURL(path.join(process.argv[2], 'server.js')));
