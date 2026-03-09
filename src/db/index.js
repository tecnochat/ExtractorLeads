import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';

// Enable verbose mode for debugging
sqlite3.verbose();

const DB_PATH = path.join(process.cwd(), 'data', 'leads.db');

let dbInstance = null;

export async function getDb() {
    if (dbInstance) return dbInstance;

    dbInstance = await open({
        filename: DB_PATH,
        driver: sqlite3.Database
    });

    return dbInstance;
}
