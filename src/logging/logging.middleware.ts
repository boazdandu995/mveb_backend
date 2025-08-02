import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { LoggingService } from './logging.service';

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger(LoggingMiddleware.name);

  constructor(private readonly loggingService: LoggingService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const { method, url, ip, headers } = req;
    const userAgent = headers['user-agent'] || '';

    // Generate request ID if not already present
    if (!req['requestId']) {
      req['requestId'] = this.generateRequestId();
    }

    // Log incoming request
    this.loggingService.log(`Incoming ${method} request to ${url}`, {
      requestId: req['requestId'],
      method,
      url,
      ip,
      userAgent,
      timestamp: new Date().toISOString(),
    });

    // Override res.end to log response
    const originalEnd = res.end;
    res.end = function (chunk?: any, encoding?: any) {
      const endTime = Date.now();
      const duration = endTime - startTime;
      const statusCode = res.statusCode;

      // Log response
      this.loggingService.log(`Response sent for ${method} ${url}`, {
        requestId: req['requestId'],
        statusCode,
        duration: `${duration}ms`,
        contentLength: res.get('content-length'),
        timestamp: new Date().toISOString(),
      });

      originalEnd.call(this, chunk, encoding);
    }.bind(this);

    next();
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
