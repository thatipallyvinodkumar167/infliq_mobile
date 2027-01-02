const mockStore = new Map<string, string>();
const mockInit = jest.fn();
const mockPartUrl = jest.fn();
const mockComplete = jest.fn();
const mockAbort = jest.fn(async () => ({}));
const mockStatus = jest.fn();
const mockPut = jest.fn();
const mockReads: number[] = [];
const MOCK_SIZE = 23 * 1024 * 1024;
const PART = 5 * 1024 * 1024;

jest.mock('../../i18n/app', () => ({ tr: (s: string) => s, locale: undefined }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
    removeItem: async (k: string) => void mockStore.delete(k),
  },
}));
jest.mock('expo-file-system', () => ({
  FileMode: { ReadOnly: 'r' },
  File: jest.fn().mockImplementation(() => ({
    write: async () => {},
    open: () => ({
      offset: 0,
      close() {},
      async readBytes(length: number) {
        const at = (this as any).offset as number;
        const size = Math.max(0, Math.min(length, MOCK_SIZE - at));
        mockReads.push(size);
        return { length: size };
      },
    }),
  })),
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  FileSystemUploadType: { BINARY_CONTENT: 0 },
  deleteAsync: async () => {},
  createUploadTask: (url: string) => ({ uploadAsync: () => mockPut(url), cancelAsync: async () => {} }),
}));
jest.mock('../infliqApi', () => ({
  mediaV2Api: {
    initMultipart: (...a: any[]) => mockInit(...a),
    getMultipartPartUrl: (...a: any[]) => mockPartUrl(...a),
    completeMultipart: (...a: any[]) => mockComplete(...a),
    abortMultipart: () => mockAbort(),
    getStatus: (...a: any[]) => mockStatus(...a),
  },
}));

import { uploadResumable } from '../media/resumableUpload';

const ok = async (url: string) => ({ status: 200, headers: { ETag: `"${url}"` } });
const upload = (extra = {}) => uploadResumable('file:///v.mp4', 'video/mp4', MOCK_SIZE, extra);

beforeEach(() => {
  mockStore.clear();
  mockReads.length = 0;
  jest.clearAllMocks();
  let n = 0;
  mockInit.mockImplementation(async () => ({ mediaId: `m${++n}`, partSizeBytes: PART, totalParts: 5, partUrls: [] }));
  mockPartUrl.mockImplementation(async (id: string, part: number) => ({ uploadUrl: `${id}/${part}` }));
  mockComplete.mockResolvedValue({});
  mockPut.mockImplementation(ok);
});

test('sends every part once, in order, reading only one part at a time', async () => {
  const seen: number[] = [];
  const res = await upload({ onProgress: (p: any) => seen.push(p.progress) });
  expect(res.mediaId).toBe('m1');
  expect(mockPut).toHaveBeenCalledTimes(5);
  expect(mockComplete.mock.calls[0][1].map((p: any) => p.partNumber)).toEqual([1, 2, 3, 4, 5]);
  expect(Math.max(...mockReads)).toBe(PART);
  expect(seen[seen.length - 1]).toBe(1);
  expect(mockStore.size).toBe(0);
});

test('a lost connection is retried without starting again', async () => {
  let failed = false;
  mockPut.mockImplementation(async (url: string) => {
    if (url.endsWith('/3') && !failed) {
      failed = true;
      throw new Error('Network request failed');
    }
    return ok(url);
  });
  const states: boolean[] = [];
  await upload({ onProgress: (p: any) => states.push(Boolean(p.waiting)) });
  expect(mockInit).toHaveBeenCalledTimes(1);
  expect(mockPut).toHaveBeenCalledTimes(6);
  expect(states).toContain(true);
  expect(states[states.length - 1]).toBe(false);
});

test('after a failure the next try sends only the missing parts', async () => {
  mockPut.mockImplementation(async (url: string) => (url.endsWith('/5') ? { status: 400, headers: {} } : ok(url)));
  await expect(upload()).rejects.toThrow('HTTP 400');
  expect(mockStore.size).toBe(1);
  expect(mockAbort).not.toHaveBeenCalled();
  const saved = Object.keys(JSON.parse([...mockStore.values()][0]).done).length;
  expect(saved).toBeGreaterThan(0);
  mockPut.mockClear();
  mockPut.mockImplementation(ok);
  const res = await upload();
  expect(res.mediaId).toBe('m1');
  expect(mockInit).toHaveBeenCalledTimes(1);
  expect(mockPut).toHaveBeenCalledTimes(5 - saved);
});

test('starts over when the server no longer knows the saved upload', async () => {
  mockPut.mockImplementation(async (url: string) => (url.endsWith('/5') ? { status: 400, headers: {} } : ok(url)));
  await expect(upload()).rejects.toThrow();
  mockPut.mockImplementation(ok);
  mockPartUrl.mockImplementation(async (id: string, part: number) => {
    if (id === 'm1') throw Object.assign(new Error('not found'), { status: 404 });
    return { uploadUrl: `${id}/${part}` };
  });
  expect((await upload()).mediaId).toBe('m2');
});

test('a lost answer to "complete" still counts as done', async () => {
  mockComplete.mockRejectedValueOnce(Object.assign(new Error('not found'), { status: 404 }));
  mockStatus.mockResolvedValue({ media: { status: 'processing' } });
  expect((await upload()).mediaId).toBe('m1');
});

test('cancelling stops the upload and clears it', async () => {
  const ctrl = new AbortController();
  mockPut.mockImplementation(async (url: string) => {
    ctrl.abort();
    return ok(url);
  });
  await expect(upload({ signal: ctrl.signal })).rejects.toThrow('Upload cancelled');
  expect(mockStore.size).toBe(0);
  expect(mockAbort).toHaveBeenCalled();
  expect(mockComplete).not.toHaveBeenCalled();
});
