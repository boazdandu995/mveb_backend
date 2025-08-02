import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { User } from '../entities/user.entity';
import { Event } from '../entities/event.entity';
import { Booking } from '../entities/booking.entity';
import { Vendor } from '../entities/vendor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Event, Booking, Vendor])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
