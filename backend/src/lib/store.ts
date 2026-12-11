import { isDeepStrictEqual } from "node:util";
import { MongoClient, type ClientSession, type Db } from "mongodb";
import type { DB } from "./types";

type CollectionName = keyof DB;
type Row<T extends CollectionName> = DB[T][number];
type RecordDoc<T extends CollectionName> = { _id: string; data: Row<T> };
const collections = ["events", "orders"] as const;
let connection: Promise<{ client: MongoClient; db: Db }> | undefined;

export function connectStore() {
  if (!connection) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("Set MONGODB_URI in backend/.env.");
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000, ignoreUndefined: true });
    connection = (async () => {
      await client.connect();
      const db = client.db(process.env.MONGODB_DB || "crown_palace");
      // Creating the collections and lock up front also supports the first transaction on a fresh database.
      for (const name of [...collections, "metadata"]) {
        await db.createCollection(name).catch((error: { code?: number }) => {
          if (error.code !== 48) throw error;
        });
      }
      await db.collection<{ _id: string; version: number }>("metadata")
        .updateOne({ _id: "write-lock" }, { $setOnInsert: { version: 0 } }, { upsert: true });
      return { client, db };
    })().catch(async (error) => {
      connection = undefined;
      await client.close();
      throw error;
    });
  }
  return connection;
}

export function records<T extends CollectionName>(db: Db, name: T) {
  return db.collection<RecordDoc<T>>(name);
}

async function loadRows<T extends CollectionName>(db: Db, name: T, session: ClientSession): Promise<Row<T>[]> {
  const projection = name === "events" ? { "data.venue": 0, "data.music": 0 } : undefined;
  return (await records(db, name).find({}, { session, projection }).toArray()).map(({ data }) => data);
}

async function load(db: Db, session: ClientSession): Promise<DB> {
  return {
    events: await loadRows(db, "events", session),
    orders: await loadRows(db, "orders", session),
  };
}

function key(row: Row<CollectionName>) {
  return "id" in row ? row.id : row.ref;
}

async function saveRows<T extends CollectionName>(db: Db, name: T, prior: Row<T>[], next: Row<T>[], session: ClientSession) {
  const oldRows = new Map(prior.map((item) => [key(item), item]));
  const changes = next.filter((item) => !isDeepStrictEqual(item, oldRows.get(key(item))));
  const newKeys = new Set(next.map(key));
  const removed = prior.map(key).filter((id) => !newKeys.has(id));
  if (changes.length || removed.length) {
    await records(db, name).bulkWrite([
      ...changes.map((data) => ({
        replaceOne: { filter: { _id: key(data) }, replacement: { _id: key(data), data }, upsert: true },
      })),
      ...removed.map((id) => ({ deleteOne: { filter: { _id: id } } })),
    ], { session });
  }
}

export async function readDB(): Promise<DB> {
  const { client, db } = await connectStore();
  return client.withSession({ snapshot: true }, (session) => load(db, session));
}

export async function mutateDB<T>(update: (db: DB) => T | Promise<T>): Promise<T> {
  const { client, db } = await connectStore();
  return client.withSession((session) => session.withTransaction(async () => {
    // All ticket inventory mutations take this same write inside the transaction.
    // MongoDB retries a conflicting transaction with a fresh view of the inventory.
    await db.collection<{ _id: string; version: number }>("metadata")
      .updateOne({ _id: "write-lock" }, { $inc: { version: 1 } }, { session });
    const before = await load(db, session);
    const next = structuredClone(before);
    const result = await update(next);
    for (const name of collections) await saveRows(db, name, before[name], next[name], session);
    return result;
  }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } }));
}
