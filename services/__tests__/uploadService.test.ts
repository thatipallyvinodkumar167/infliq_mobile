const mockGetMediaLibraryPermissionsAsync = jest.fn();
const mockRequestMediaLibraryPermissionsAsync = jest.fn();
const mockLaunchImageLibraryAsync = jest.fn();
const mockGetPendingResultAsync = jest.fn();
const mockManipulateAsync = jest.fn();
const mockGetInfoAsync = jest.fn();
const mockCopyAsync = jest.fn();
const mockDeleteAsync = jest.fn();
const mockCreateUploadTask = jest.fn();
const mockPresign = jest.fn();
const mockComplete = jest.fn();
const mockGetStatus = jest.fn();

jest.mock('../../i18n/app', () => ({ tr: (s: string) => s, locale: undefined }));
jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Image: { getSize: (_uri: string, ok: (w: number, h: number) => void) => ok(4000, 3000) },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));

jest.mock('expo-image-picker', () => ({
  getMediaLibraryPermissionsAsync: (...args: any[]) => mockGetMediaLibraryPermissionsAsync(...args),
  requestMediaLibraryPermissionsAsync: (...args: any[]) => mockRequestMediaLibraryPermissionsAsync(...args),
  launchImageLibraryAsync: (...args: any[]) => mockLaunchImageLibraryAsync(...args),
  getPendingResultAsync: (...args: any[]) => mockGetPendingResultAsync(...args),
}));

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: (...args: any[]) => mockManipulateAsync(...args),
  SaveFormat: { JPEG: 'jpeg' },
}));

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  FileSystemUploadType: { BINARY_CONTENT: 0 },
  getInfoAsync: (...args: any[]) => mockGetInfoAsync(...args),
  copyAsync: (...args: any[]) => mockCopyAsync(...args),
  deleteAsync: (...args: any[]) => mockDeleteAsync(...args),
  createUploadTask: (...args: any[]) => mockCreateUploadTask(...args),
}));

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation(() => ({
    slice: jest.fn(),
  })),
}));

jest.mock('../infliqApi', () => ({
  mediaV2Api: {
    presign: (...args: any[]) => mockPresign(...args),
    complete: (...args: any[]) => mockComplete(...args),
    getStatus: (...args: any[]) => mockGetStatus(...args),
    initMultipart: jest.fn(),
    getMultipartPartUrl: jest.fn(),
    completeMultipart: jest.fn(),
    abortMultipart: jest.fn(),
  },
}));

import {
  inferMediaType,
  inferMimeType,
  pickMediaSafely,
  uploadMediaAsset,
  withRetry,
} from '../media/uploadService';

describe('uploadService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockRequestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockManipulateAsync.mockResolvedValue({ uri: 'file:///cache/resized.jpg' });
    mockGetInfoAsync.mockResolvedValue({ exists: true, size: 204800 });
    mockDeleteAsync.mockResolvedValue(undefined);
    mockComplete.mockResolvedValue({ success: true });
    mockGetStatus.mockResolvedValue({ media: { cdn_url: 'https://cdn.infliq.app/img.jpg' } });
  });

  test('inferMediaType and inferMimeType handle video and image extensions', () => {
    expect(inferMediaType('file:///video.mp4')).toBe('video');
    expect(inferMediaType('file:///photo.jpg')).toBe('image');
    expect(inferMimeType('file:///clip.mov', 'video')).toBe('video/quicktime');
    expect(inferMimeType('file:///pic.png', 'image')).toBe('image/png');
  });

  test('pickMediaSafely handles permission denial, cancellation, empty assets, and native errors', async () => {
    mockGetMediaLibraryPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    mockRequestMediaLibraryPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    const blocked = await pickMediaSafely({ mediaTypes: ['images'] });
    expect(blocked.status).toBe('blocked');

    mockLaunchImageLibraryAsync.mockResolvedValueOnce({ canceled: true, assets: [] });
    const canceled = await pickMediaSafely({ mediaTypes: ['images'] });
    expect(canceled.status).toBe('canceled');

    mockLaunchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [] });
    const empty = await pickMediaSafely({ mediaTypes: ['images'] });
    expect(empty.status).toBe('error');

    mockLaunchImageLibraryAsync.mockRejectedValueOnce(new Error('Activity destroyed'));
    const nativeErr = await pickMediaSafely({ mediaTypes: ['images'] });
    expect(nativeErr.status).toBe('error');
    expect(nativeErr.message).toContain('Activity destroyed');
  });

  test('pickMediaSafely returns one file by default and several, in order, up to the limit', async () => {
    const files = ['a.jpg', 'b.mp4', 'c.jpg', 'd.jpg'].map((n) => ({ uri: `file:///${n}` }));
    mockLaunchImageLibraryAsync.mockClear();
    mockLaunchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: files });

    const one = await pickMediaSafely({ mediaTypes: ['images'] });
    expect(one.assets).toHaveLength(1);
    expect(mockLaunchImageLibraryAsync.mock.calls[0][0]).not.toHaveProperty('allowsMultipleSelection');

    const three = await pickMediaSafely({ mediaTypes: ['images', 'videos'], limit: 3 });
    expect(three.assets?.map((x) => x.uri)).toEqual(['file:///a.jpg', 'file:///b.mp4', 'file:///c.jpg']);
    expect(three.assets?.map((x) => x.type)).toEqual(['image', 'video', 'image']);
    expect(three.asset).toBe(three.assets?.[0]);
    expect(mockLaunchImageLibraryAsync.mock.calls[1][0]).toMatchObject({ allowsMultipleSelection: true, selectionLimit: 3 });
  });

  test('withRetry retries transient errors and stops on AbortSignal', async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error('Network timeout');
        return 'ok';
      },
      { baseDelayMs: 5, maxAttempts: 3 },
    );
    expect(result).toBe('ok');
    expect(calls).toBe(3);

    const ctrl = new AbortController();
    ctrl.abort();
    await expect(withRetry(async () => 'never', { signal: ctrl.signal })).rejects.toThrow('Upload cancelled');
  });

  test('uploadMediaAsset resizes image, streams upload, recovers 403 expired presign, and cleans temp files', async () => {
    mockPresign
      .mockResolvedValueOnce({ mediaId: 'm1', uploadUrl: 'https://s3/old', headers: {} })
      .mockResolvedValueOnce({ mediaId: 'm2', uploadUrl: 'https://s3/fresh', headers: {} });

    let uploadAttempt = 0;
    mockCreateUploadTask.mockImplementation((_url, _uri, _opts, cb) => ({
      uploadAsync: jest.fn().mockImplementation(async () => {
        uploadAttempt += 1;
        if (uploadAttempt === 1) return { status: 403 };
        cb?.({ totalBytesSent: 204800, totalBytesExpectedToSend: 204800 });
        return { status: 200 };
      }),
      cancelAsync: jest.fn().mockResolvedValue(undefined),
    }));

    const res = await uploadMediaAsset({ uri: 'file:///DCIM/photo.jpg', type: 'image' });
    expect(res.mediaId).toBe('m2');
    expect(res.cdnUrl).toBe('https://cdn.infliq.app/img.jpg');
    expect(mockPresign).toHaveBeenCalledTimes(2);
    expect(mockDeleteAsync).toHaveBeenCalledWith('file:///cache/resized.jpg', { idempotent: true });
  });

  test('uploadMediaAsset rejects empty video files before presigning', async () => {
    mockGetInfoAsync.mockResolvedValueOnce({ exists: true, size: 100 });
    await expect(
      uploadMediaAsset({ uri: 'file:///DCIM/empty.mp4', type: 'video' }),
    ).rejects.toThrow('empty');
    expect(mockPresign).not.toHaveBeenCalled();
  });
});
