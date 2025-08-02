import { Module } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { LoggingService } from './logging.service';
import { LoggingInterceptor } from './logging.interceptor';

@Module({
  providers: [LoggingService, LoggingInterceptor, Logger],
  exports: [LoggingService, LoggingInterceptor, Logger],
})
export class LoggingModule {}
