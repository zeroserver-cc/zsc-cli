import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { AddressInfo } from 'net';
import { DumpDownloadError, downloadDumpFile } from '../dumpFileDownloader';

const BODY = Buffer.from('PGDMP-dump-content');
const SHA = crypto.createHash('sha256').update(BODY).digest('hex');

describe('downloadDumpFile', () => {
  let server: http.Server;
  let dir: string;
  let url: string;
  let status = 200;
  let seenAuth: string | undefined;

  beforeEach(async () => {
    status = 200;
    dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'zs-dump-'));
    server = http.createServer((req, res) => {
      seenAuth = req.headers.authorization;
      res.writeHead(status, { 'content-length': status === 200 ? BODY.length : 0 });
      res.end(status === 200 ? BODY : undefined);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/file`;
  });
  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await fs.promises.rm(dir, { recursive: true, force: true });
  });

  it('saves a private file once size and checksum match', async () => {
    const destination = path.join(dir, 'out.dump');
    const result = await downloadDumpFile({
      url,
      token: 't',
      destination,
      expectedSha256: SHA,
      expectedSizeBytes: BODY.length
    });

    expect(result.sizeBytes).toBe(BODY.length);
    expect(seenAuth).toBe('Bearer t');
    expect((await fs.promises.readFile(destination)).equals(BODY)).toBe(true);
    expect((await fs.promises.stat(destination)).mode & 0o777).toBe(0o600);
    expect(await fs.promises.readdir(dir)).toEqual(['out.dump']);
  });

  it('discards the file when the checksum differs', async () => {
    const destination = path.join(dir, 'out.dump');
    await expect(
      downloadDumpFile({ url, token: 't', destination, expectedSha256: 'f'.repeat(64) })
    ).rejects.toBeInstanceOf(DumpDownloadError);
    expect(await fs.promises.readdir(dir)).toEqual([]);
  });

  it('explains a dump that was already taken and leaves nothing behind', async () => {
    status = 409;
    const destination = path.join(dir, 'out.dump');
    await expect(downloadDumpFile({ url, token: 't', destination })).rejects.toThrow(
      /already downloaded/
    );
    expect(await fs.promises.readdir(dir)).toEqual([]);
  });
});
