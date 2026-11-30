import axios from 'axios';
import crypto from 'crypto';
import { createWriteStream } from 'fs';
import { rename, rm } from 'fs/promises';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

export interface DumpDownloadRequest {
  url: string;
  token: string;
  destination: string;
  expectedSha256?: string | null;
  expectedSizeBytes?: number | null;
}

export class DumpDownloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DumpDownloadError';
  }
}

/**
 * Streams the dump to `<destination>.part` (owner-only, 0600) and renames it
 * into place once its size and checksum match what the server announced, so a
 * broken transfer never leaves something that looks like a finished dump.
 */
export async function downloadDumpFile(
  request: DumpDownloadRequest
): Promise<{ sizeBytes: number }> {
  const partial = `${request.destination}.part`;
  const hash = crypto.createHash('sha256');
  let sizeBytes = 0;
  try {
    const response = await axios.get<Readable>(request.url, {
      headers: { Authorization: `Bearer ${request.token}` },
      responseType: 'stream',
      // No overall timeout: a large dump takes as long as the link needs.
      timeout: 0
    });
    response.data.on('data', (chunk: Buffer) => {
      sizeBytes += chunk.length;
      hash.update(chunk);
    });
    await pipeline(response.data, createWriteStream(partial, { mode: 0o600, flags: 'wx' }));
  } catch (err) {
    await rm(partial, { force: true });
    if (axios.isAxiosError(err) && err.response?.status === 409) {
      throw new DumpDownloadError(
        'The dump was already downloaded or is no longer available. Run the command again.'
      );
    }
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      throw new DumpDownloadError(
        'The dump is no longer available (it expires after a short time). Run the command again.'
      );
    }
    throw err;
  }

  if (
    (request.expectedSizeBytes != null && sizeBytes !== request.expectedSizeBytes) ||
    (request.expectedSha256 && hash.digest('hex') !== request.expectedSha256)
  ) {
    await rm(partial, { force: true });
    throw new DumpDownloadError(
      'The downloaded file does not match the dump announced by the server; it was discarded.'
    );
  }
  await rename(partial, request.destination);
  return { sizeBytes };
}
