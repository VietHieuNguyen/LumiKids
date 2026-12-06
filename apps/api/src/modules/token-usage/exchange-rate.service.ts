import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { parseVcbRate } from './usage-accounting.js';

export const VCB_RATE_SOURCE = 'https://www.vietcombank.com.vn/vi-VN/KHCN/Cong-cu-tien-ich/Ty-gia';
export const VCB_RATE_XML = 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx';
type Quote = { usdToVnd: { toString(): string }; fetchedAt: Date; quotedAt: string | null };
@Injectable()
export class ExchangeRateService {
  private readonly logger = new Logger('AiExchangeRate');
  private inFlight: Promise<ReturnType<ExchangeRateService['present']>> | null = null;
  constructor(private readonly db: PrismaService) {}
  private present(quote: Quote) {
    return { usdToVnd: quote.usdToVnd.toString(), fetchedAt: quote.fetchedAt.toISOString(), quotedAt: quote.quotedAt, source: 'Vietcombank · bán USD', sourceUrl: VCB_RATE_SOURCE, stale: Date.now() - quote.fetchedAt.getTime() > 86_400_000 };
  }
  async current() {
    try {
      const saved = await this.db.aiExchangeRate.findFirst({ orderBy: { fetchedAt: 'desc' } });
      return saved ? this.present(saved) : null;
    } catch {
      this.logger.warn('Không đọc được tỷ giá đã lưu; tiếp tục thống kê bằng USD.');
      return null;
    }
  }
  sync() {
    this.inFlight ??= this.fetchQuote().finally(() => { this.inFlight = null; });
    return this.inFlight;
  }
  private async fetchQuote() {
    try {
      const response = await fetch(VCB_RATE_XML, { signal: AbortSignal.timeout(2500), cache: 'no-store' });
      if (!response.ok) throw new Error('Exchange rate source unavailable');
      const xml = await response.text();
      const rate = parseVcbRate(xml);
      if (!rate) throw new Error('USD selling rate missing');
      const quotedAt = xml.match(/<DateTime>([^<]+)<\/DateTime>/i)?.[1]?.trim() ?? null;
      const quote = await this.db.$transaction(async (tx) => {
        const saved = await tx.aiExchangeRate.create({ data: { usdToVnd: rate, quotedAt } });
        await tx.$executeRaw`
          UPDATE "AiTokenUsage"
          SET "estimatedCostVnd" = ROUND("estimatedCostUsd" * ${saved.usdToVnd}::numeric, 6),
              "usdToVnd" = ${saved.usdToVnd},
              "fxFetchedAt" = ${saved.fetchedAt}
          WHERE "estimatedCostVnd" IS NULL AND "estimatedCostUsd" IS NOT NULL
        `;
        return saved;
      });
      return this.present(quote);
    } catch {
      this.logger.warn('Chưa đồng bộ được tỷ giá USD/VND.');
      throw new ServiceUnavailableException('Chưa đồng bộ được tỷ giá.');
    }
  }
}
