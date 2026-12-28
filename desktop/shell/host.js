// Runs the unchanged game server. Windows has no SIGTERM, so the window asks for the server's save-and-stop this way.
process.parentPort.on('message', e => { if (e.data === 'quit') process.emit('SIGTERM'); });
await import('./game/server.js');
