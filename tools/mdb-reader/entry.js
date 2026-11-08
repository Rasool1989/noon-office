import { Buffer } from 'buffer';
if (!globalThis.Buffer) globalThis.Buffer = Buffer;
import MDBReader from 'mdb-reader';
globalThis.NoonMDB = { read(bytes, password) { return new MDBReader(Buffer.from(bytes), password ? { password } : undefined); } };
