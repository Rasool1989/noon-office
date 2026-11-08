// globals that the Node-style dependencies expect, provided only inside the bundle
import { Buffer } from 'buffer';
const process = { env: {}, browser: true, version: '', versions: {}, nextTick: (f, ...a) => Promise.resolve().then(() => f(...a)) };
export { Buffer, process };
