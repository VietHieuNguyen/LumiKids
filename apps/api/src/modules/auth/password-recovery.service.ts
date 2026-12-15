import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { ResetPasswordInput } from '@lumikids/shared';
import verificationConfig from '../../common/config/verification.config.js';
import { MailService } from '../../common/mail/mail.service.js';
import { SlidingWindowLimiter } from '../../common/security/sliding-window-limiter.js';
import { PasswordService } from './password.service.js';
import { PasswordRecoveryRepository } from './password-recovery.repository.js';
import { ApiProblem } from '../../common/http/api-problem.js';

@Injectable()
export class PasswordRecoveryService {
  private readonly logger = new Logger('PasswordRecovery');
  private readonly perEmail = new SlidingWindowLimiter(5, 3_600_000);
  private readonly globalMail = new SlidingWindowLimiter(100, 3_600_000);
  constructor(
    private readonly repository: PasswordRecoveryRepository,
    private readonly passwords: PasswordService,
    private readonly mail: MailService,
    @Inject(verificationConfig.KEY) private readonly config: ConfigType<typeof verificationConfig>,
  ) {}

  private digest(userId: string, code: string) {
    return createHmac('sha256', this.config.codeSecret).update(`password-recovery:${userId}:${code}`).digest('hex');
  }

  async request(email: string) {
    // Public responses stay identical whether delivery is queued or rate limited.
    if (this.perEmail.take(email)) {
      setImmediate(() => {
        void this.deliverRequest(email).catch(() => this.logger.error('Không xử lý được yêu cầu khôi phục mật khẩu.'));
      });
    }
    return { accepted: true, expiresInMinutes: this.config.ttlMinutes };
  }

  private async deliverRequest(email: string): Promise<void> {
    const guardian = await this.repository.findGuardian(email);
    if (!guardian) return;
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const issued = await this.repository.issue(guardian.userId, this.digest(guardian.userId, code), new Date(Date.now() + this.config.ttlMinutes * 60_000));
    if (!issued || !this.globalMail.take('all')) return;
    if (this.mail.enabled) {
      try {
        await this.mail.send({
          to: email,
          subject: 'LumiKids: mã đặt lại mật khẩu',
          text: `Mã đặt lại mật khẩu LumiKids: ${code}. Mã có hiệu lực ${this.config.ttlMinutes} phút và chỉ dùng một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
          html: `<p>Mã đặt lại mật khẩu LumiKids:</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>Mã có hiệu lực ${this.config.ttlMinutes} phút và chỉ dùng một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>`,
        });
      } catch { this.logger.error('Không gửi được email khôi phục mật khẩu.'); }
    } else { this.logger.error('Chưa cấu hình SMTP để gửi email khôi phục mật khẩu.'); }
  }

  async reset(input: ResetPasswordInput): Promise<void> {
    const invalid = () => new ApiProblem('PASSWORD_RECOVERY_INVALID');
    const guardian = await this.repository.findGuardian(input.email);
    if (!guardian) throw invalid();
    const row = await this.repository.find(guardian.userId);
    if (!row || row.expiresAt <= new Date() || row.attempts >= this.config.maxAttempts) throw invalid();
    const digest = this.digest(guardian.userId, input.code);
    if (!timingSafeEqual(Buffer.from(digest, 'hex'), Buffer.from(row.codeDigest, 'hex'))) {
      await this.repository.fail(guardian.userId, row.codeDigest);
      throw invalid();
    }
    const hash = await this.passwords.hash(input.newPassword);
    if (!await this.repository.consume(guardian.userId, digest, hash)) throw invalid();
  }
}
