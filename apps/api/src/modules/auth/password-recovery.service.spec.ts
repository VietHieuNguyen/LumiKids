import { createHmac } from 'node:crypto';
import { PasswordRecoveryService } from './password-recovery.service.js';
import type { OutgoingMail } from '../../common/mail/mail.service.js';
import { ApiExceptionFilter } from '../../common/http/api-response.js';

const email = 'parent@example.test';
const config = { codeSecret: 'secret', ttlMinutes: 15, maxAttempts: 5, resendAfterSeconds: 60, maxCodesPerEmailPerHour: 5, maxMailsPerHour: 100 };
function setup() {
  let row: { codeDigest: string; expiresAt: Date; attempts: number; sentAt: Date } | null = null;
  let active = true;
  let changes = 0;
  const repository = {
    findGuardian: vi.fn(async () => active ? { userId: 'parent-1' } : null),
    find: vi.fn(async () => row),
    issue: vi.fn(async (_id: string, digest: string, expiresAt: Date) => { if (row && Date.now() - row.sentAt.getTime() < 60_000) return false; row = { codeDigest: digest, expiresAt, attempts: 0, sentAt: new Date() }; return true; }),
    fail: vi.fn(async () => { if (row) row.attempts++; }),
    consume: vi.fn(async (_id: string, digest: string, hash: string) => {
      if (!active || !row || row.codeDigest !== digest || row.expiresAt <= new Date() || row.attempts >= 5) return false;
      row = null; changes++; return hash === 'new-hash';
    }),
  };
  const mail = { enabled: true, send: vi.fn(async (_mail: OutgoingMail) => {}) };
  const passwords = { hash: vi.fn(async () => 'new-hash') };
  const service = new PasswordRecoveryService(repository as never, passwords as never, mail as never, config as never);
  return { service, repository, mail, passwords, disable: () => { active = false; }, expire: () => { if (row) row.expiresAt = new Date(0); }, changes: () => changes };
}
function mailedCode(mail: ReturnType<typeof setup>['mail']) {
  return mail.send.mock.calls[0][0].text.match(/\b\d{6}\b/)![0];
}
async function requestAndDeliver(s: ReturnType<typeof setup>, address = email) {
  const result = await s.service.request(address);
  await new Promise<void>(resolve => setImmediate(resolve));
  return result;
}
describe('guardian password recovery', () => {
  it('returns the same response for eligible and unknown/disabled accounts', async () => {
    const s = setup();
    const eligible = await requestAndDeliver(s);
    s.disable();
    expect(await s.service.request('missing@example.test')).toEqual(eligible);
    expect(s.mail.send).toHaveBeenCalledTimes(1);
  });
  it('stores a purpose-bound digest and accepts a correct code once', async () => {
    const s = setup(); await requestAndDeliver(s);
    const code = mailedCode(s.mail);
    expect(s.repository.issue.mock.calls[0][1]).toBe(createHmac('sha256', config.codeSecret).update(`password-recovery:parent-1:${code}`).digest('hex'));
    await s.service.reset({ email, code, newPassword: 'a-new-password' });
    await expect(s.service.reset({ email, code, newPassword: 'another-password' })).rejects.toThrow();
    expect(s.changes()).toBe(1);
  });
  it('rejects expired codes and locks a code after five wrong attempts', async () => {
    const expired = setup(); await requestAndDeliver(expired); expired.expire();
    await expect(expired.service.reset({ email, code: mailedCode(expired.mail), newPassword: 'a-new-password' })).rejects.toThrow();
    const s = setup(); await requestAndDeliver(s);
    const code = mailedCode(s.mail); const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await expect(s.service.reset({ email, code: wrong, newPassword: 'a-new-password' })).rejects.toThrow();
    await expect(s.service.reset({ email, code, newPassword: 'a-new-password' })).rejects.toThrow();
    expect(s.changes()).toBe(0);
  });
  it('keeps generic acceptance when email delivery fails and suppresses rapid resends', async () => {
    const s = setup(); s.mail.send.mockRejectedValueOnce(new Error('SMTP unavailable'));
    await expect(requestAndDeliver(s)).resolves.toEqual({ accepted: true, expiresInMinutes: 15 });
    await requestAndDeliver(s);
    expect(s.mail.send).toHaveBeenCalledTimes(1);
  });
  it('does not allow a disabled guardian to reset even with a valid code', async () => {
    const s = setup(); await requestAndDeliver(s); const code = mailedCode(s.mail); s.disable();
    await expect(s.service.reset({ email, code, newPassword: 'a-new-password' })).rejects.toThrow();
    expect(s.changes()).toBe(0);
  });
  it('returns acceptance while SMTP is still pending', async () => {
    const s = setup();
    let release: (() => void) | undefined;
    s.mail.send.mockImplementationOnce(() => new Promise<void>(resolve => { release = resolve; }));
    const result = await Promise.race([s.service.request(email), new Promise((_, reject) => setTimeout(() => reject(new Error('SMTP delayed public response')), 50))]);
    expect(result).toEqual({ accepted: true, expiresInMinutes: 15 });
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(s.mail.send).toHaveBeenCalledTimes(1);
    release?.();
  });
  it('preserves invalid-code guidance through the real HTTP exception filter', async () => {
    const s = setup();
    let failure: unknown;
    try { await s.service.reset({ email, code: '000000', newPassword: 'a-new-password' }); } catch (error) { failure = error; }
    const response = { setHeader: vi.fn(), status: vi.fn(), json: vi.fn() };
    response.status.mockReturnValue(response);
    new ApiExceptionFilter().catch(failure, { switchToHttp: () => ({ getResponse: () => response }) } as never);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'PASSWORD_RECOVERY_INVALID', message: expect.stringContaining('yêu cầu mã mới') }));
  });
});
