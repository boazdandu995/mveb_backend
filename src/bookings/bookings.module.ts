import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsService } from './bookings.service';
import { BookingsController } from './bookings.controller';
import { Booking } from '../entities/booking.entity';
import { Event } from '../entities/event.entity';
import { User } from '../entities/user.entity';
import { Vendor } from '../entities/vendor.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { LoggingModule } from '../logging';

@Module({
  imports: [
    TypeOrmModule.forFeature([Booking, Event, User, Vendor]),
    NotificationsModule,
    LoggingModule,
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
