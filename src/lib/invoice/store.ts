// Lager for faktura og tilbud i browserens IndexedDB. Data ligger kun i denne browser på denne enhed.
// Kan IndexedDB ikke åbnes (fx blokeret lager), bruges et midlertidigt lager i hukommelsen, og siden siger det.
import type { InvoiceData } from './backup';
import { DEFAULT_SETTINGS, type Customer, type Doc, type Product, type RegisterEntry, type Settings } from './model';

export const DB_NAME = 'nocloudkit-faktura';
const VERSION = 1;
const STORES = ['kv', 'customers', 'products', 'docs', 'register'] as const;
type StoreName = (typeof STORES)[number];

export interface Meta {
  /** ISO-tidspunkt for seneste backup, eller null. */
  lastBackup: string | null;
  /** Antal nye fakturaer i registret siden seneste backup. */
  issuedSinceBackup: number;
  /** Dokumentet, der sidst var åbent. */
  currentDocId: string | null;
}

export const DEFAULT_META: Meta = { lastBackup: null, issuedSinceBackup: 0, currentDocId: null };

export interface InvoiceStore {
  /** false: data gemmes kun, mens siden er åben. */
  persistent: boolean;
  load(): Promise<InvoiceData & { meta: Meta }>;
  put(store: 'customers', value: Customer): Promise<void>;
  put(store: 'products', value: Product): Promise<void>;
  put(store: 'docs', value: Doc): Promise<void>;
  put(store: 'register', value: RegisterEntry): Promise<void>;
  remove(store: 'customers' | 'products' | 'docs', id: string): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  saveMeta(meta: Meta): Promise<void>;
  /** Erstatter alt (indlæsning af backup). */
  replaceAll(data: InvoiceData, meta: Meta): Promise<void>;
}

const done = (req: IDBRequest | IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    if (req instanceof IDBTransaction) {
      req.oncomplete = () => resolve();
      req.onerror = req.onabort = () => reject(req.error);
    } else {
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    }
  });

function result<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function openIdb(): Promise<IDBDatabase> {
  const req = indexedDB.open(DB_NAME, VERSION);
  req.onupgradeneeded = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    for (const name of ['customers', 'products', 'docs'] as const) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
    if (!db.objectStoreNames.contains('register')) db.createObjectStore('register', { keyPath: 'docId' });
  };
  return result(req);
}

function idbStore(db: IDBDatabase): InvoiceStore {
  const tx = (names: StoreName | StoreName[], mode: IDBTransactionMode = 'readonly') => db.transaction(names, mode);
  return {
    persistent: true,
    async load() {
      const t = tx([...STORES]);
      const all = <T>(name: StoreName) => result(t.objectStore(name).getAll() as IDBRequest<T[]>);
      const [settings, meta, customers, products, docs, register] = await Promise.all([
        result(t.objectStore('kv').get('settings') as IDBRequest<Settings | undefined>),
        result(t.objectStore('kv').get('meta') as IDBRequest<Meta | undefined>),
        all<Customer>('customers'),
        all<Product>('products'),
        all<Doc>('docs'),
        all<RegisterEntry>('register'),
      ]);
      return { settings: settings ?? structuredClone(DEFAULT_SETTINGS), meta: { ...DEFAULT_META, ...meta }, customers, products, docs, register };
    },
    async put(name: StoreName, value: unknown) {
      const t = tx(name, 'readwrite');
      t.objectStore(name).put(value);
      await done(t);
    },
    async remove(name, id) {
      const t = tx(name, 'readwrite');
      t.objectStore(name).delete(id);
      await done(t);
    },
    async saveSettings(settings) {
      const t = tx('kv', 'readwrite');
      t.objectStore('kv').put(settings, 'settings');
      await done(t);
    },
    async saveMeta(meta) {
      const t = tx('kv', 'readwrite');
      t.objectStore('kv').put(meta, 'meta');
      await done(t);
    },
    async replaceAll(data, meta) {
      const t = tx([...STORES], 'readwrite');
      for (const name of STORES) t.objectStore(name).clear();
      t.objectStore('kv').put(data.settings, 'settings');
      t.objectStore('kv').put(meta, 'meta');
      for (const c of data.customers) t.objectStore('customers').put(c);
      for (const p of data.products) t.objectStore('products').put(p);
      for (const d of data.docs) t.objectStore('docs').put(d);
      for (const r of data.register) t.objectStore('register').put(r);
      await done(t);
    },
  };
}

/** Lager i hukommelsen, når IndexedDB ikke kan bruges. */
function memoryStore(): InvoiceStore {
  let data: InvoiceData & { meta: Meta } = {
    settings: structuredClone(DEFAULT_SETTINGS),
    meta: { ...DEFAULT_META },
    customers: [],
    products: [],
    docs: [],
    register: [],
  };
  const list = (name: 'customers' | 'products' | 'docs' | 'register') => data[name] as { id?: string; docId?: string }[];
  return {
    persistent: false,
    async load() {
      return structuredClone(data);
    },
    async put(name: 'customers' | 'products' | 'docs' | 'register', value: unknown) {
      const key = name === 'register' ? 'docId' : 'id';
      const v = structuredClone(value) as Record<string, string>;
      const l = list(name);
      const i = l.findIndex((x) => (x as Record<string, string>)[key] === v[key]);
      if (i >= 0) l[i] = v;
      else l.push(v);
    },
    async remove(name, id) {
      (data[name] as { id: string }[]) = (data[name] as { id: string }[]).filter((x) => x.id !== id);
    },
    async saveSettings(settings) {
      data.settings = structuredClone(settings);
    },
    async saveMeta(meta) {
      data.meta = { ...meta };
    },
    async replaceAll(d, meta) {
      data = structuredClone({ ...d, meta });
    },
  };
}

export async function openStore(): Promise<InvoiceStore> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('Ingen IndexedDB');
    return idbStore(await openIdb());
  } catch {
    return memoryStore();
  }
}
