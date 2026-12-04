import fs from 'node:fs';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const WIN_SYSTEM_MONGOD = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';

export async function startTestReplSet(): Promise<MongoMemoryReplSet> {
  const hasSystemBinary = fs.existsSync(WIN_SYSTEM_MONGOD);
  return MongoMemoryReplSet.create({
    replSet: {
      count: 1,
      configSettings: { electionTimeoutMillis: 5000 },
    },
    ...(hasSystemBinary ? { binary: { systemBinary: WIN_SYSTEM_MONGOD } } : {}),
  });
}
