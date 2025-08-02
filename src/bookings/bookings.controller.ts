import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { UserRole } from '../entities/user.entity';
import { BookingsService } from './bookings.service';
import { CreateBookingDto, UpdateBookingDto } from '../dto/booking.dto';
import { UserFromJwt } from '../types/auth.types';

@ApiTags('Bookings')
@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @Roles(UserRole.USER)
  @ApiOperation({ summary: 'Create booking' })
  @ApiResponse({ status: 201, description: 'Booking created successfully' })
  @ApiResponse({ status: 400, description: 'Not enough tickets available' })
  create(
    @Body() createBookingDto: CreateBookingDto,
    @CurrentUser() user: UserFromJwt,
  ) {
    return this.bookingsService.create(createBookingDto, user.sub);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all bookings (admin only)' })
  @ApiResponse({ status: 200, description: 'List of all bookings' })
  findAll() {
    return this.bookingsService.findAll();
  }

  @Get('my-bookings')
  @Roles(UserRole.USER)
  @ApiOperation({ summary: 'Get user bookings' })
  @ApiResponse({ status: 200, description: 'List of user bookings' })
  findMyBookings(@CurrentUser() user: UserFromJwt) {
    return this.bookingsService.findByUser(user.sub);
  }

  @Get('my-bookings/analytics')
  @Roles(UserRole.USER)
  @ApiOperation({ summary: 'Get user booking analytics' })
  @ApiResponse({ status: 200, description: 'User booking analytics' })
  getMyBookingAnalytics(@CurrentUser() user: UserFromJwt) {
    return this.bookingsService.getBookingAnalytics(user.sub);
  }

  @Get('vendor')
  @Roles(UserRole.VENDOR)
  @ApiOperation({ summary: 'Get vendor bookings' })
  @ApiResponse({ status: 200, description: 'List of vendor bookings' })
  findVendorBookings(@CurrentUser() user: UserFromJwt) {
    if (!user.vendorId) {
      throw new Error(
        'Vendor ID not found in token. Please refresh your token or contact support if you recently created a vendor profile.',
      );
    }
    return this.bookingsService.findByVendor(user.vendorId);
  }

  @Get('event/:eventId')
  @Roles(UserRole.VENDOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get bookings for specific event' })
  @ApiResponse({ status: 200, description: 'List of event bookings' })
  findByEvent(@Param('eventId') eventId: string) {
    return this.bookingsService.findByEvent(+eventId);
  }

  @Get(':id')
  @Roles(UserRole.USER, UserRole.VENDOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get booking by ID' })
  @ApiResponse({ status: 200, description: 'Booking details' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  findOne(@Param('id') id: string) {
    return this.bookingsService.findOne(+id);
  }

  @Patch(':id')
  @Roles(UserRole.USER)
  @ApiOperation({ summary: 'Update booking' })
  @ApiResponse({ status: 200, description: 'Booking updated successfully' })
  update(@Param('id') id: string, @Body() updateBookingDto: UpdateBookingDto) {
    return this.bookingsService.update(+id, updateBookingDto);
  }

  @Delete(':id')
  @Roles(UserRole.USER)
  @ApiOperation({ summary: 'Cancel booking' })
  @ApiResponse({ status: 200, description: 'Booking cancelled successfully' })
  remove(@Param('id') id: string) {
    return this.bookingsService.remove(+id);
  }

  // Admin analytics endpoints
  @Get('admin/analytics')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get admin booking analytics' })
  @ApiResponse({ status: 200, description: 'Admin booking analytics' })
  getAdminBookingAnalytics() {
    return this.bookingsService.getAdminBookingAnalytics();
  }

  @Get('admin/revenue')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get admin revenue analytics' })
  @ApiResponse({ status: 200, description: 'Admin revenue analytics' })
  getAdminRevenueAnalytics() {
    return this.bookingsService.getAdminRevenueAnalytics();
  }
}
