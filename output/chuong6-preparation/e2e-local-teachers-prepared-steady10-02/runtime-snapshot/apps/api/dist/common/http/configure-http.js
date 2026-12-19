import { BadRequestException, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import authConfig from '../config/auth.config.js';
export function configureHttp(app) {
    const config = app.get(authConfig.KEY);
    app.setGlobalPrefix('api/v1');
    app.use(helmet());
    app.use(cookieParser());
    app.enableCors({
        origin: config.origins,
        credentials: true,
        allowedHeaders: ['Authorization', 'Content-Type', 'X-CSRF-Protection'],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    });
    app.useGlobalPipes(new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        forbidUnknownValues: true,
        validationError: { target: false, value: false },
        exceptionFactory: () => new BadRequestException('Request validation failed.'),
    }));
}
//# sourceMappingURL=configure-http.js.map