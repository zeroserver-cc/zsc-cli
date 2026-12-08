import { PassThrough } from 'stream';
import { prompt, readStdin } from '../prompt';

describe('readStdin', () => {
  it('rejects fast when stdin is a TTY (nothing piped) instead of blocking', async () => {
    const original = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });

    try {
      await expect(readStdin()).rejects.toThrow(/stdin is a TTY/);
    } finally {
      if (original) {
        Object.defineProperty(process.stdin, 'isTTY', original);
      }
    }
  });
});

describe('prompt', () => {
  function withStdin(input: PassThrough, run: () => Promise<void>): Promise<void> {
    const original = Object.getOwnPropertyDescriptor(process, 'stdin');
    Object.defineProperty(process, 'stdin', { value: input, configurable: true });
    const restore = () => original && Object.defineProperty(process, 'stdin', original);
    return run().finally(restore);
  }

  it('resolves with the trimmed answer, not the empty close fallback', async () => {
    const input = new PassThrough();
    await withStdin(input, async () => {
      const answer = prompt('Email: ');
      input.write('dev@zsc.cloud \n');
      await expect(answer).resolves.toBe('dev@zsc.cloud');
    });
  });

  it('resolves empty when stdin closes without an answer', async () => {
    const input = new PassThrough();
    await withStdin(input, async () => {
      const answer = prompt('Email: ');
      input.end();
      await expect(answer).resolves.toBe('');
    });
  });
});
