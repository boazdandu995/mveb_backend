import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Booking, BookingStatus } from '../entities/booking.entity';
import { Event, EventStatus } from '../entities/event.entity';
import { User } from '../entities/user.entity';
import { Vendor } from '../entities/vendor.entity';
import { CreateBookingDto, UpdateBookingDto } from '../dto/booking.dto';
import { EmailService } from '../notifications/email.service';
import { LoggingService, LogMethod, LogError } from '../logging';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
    @InjectRepository(Event)
    private eventRepository: Repository<Event>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
    private dataSource: DataSource,
    private emailService: EmailService,
    private loggingService: LoggingService,
  ) {}

  @LogMethod({ includeArgs: true })
  async create(
    createBookingDto: CreateBookingDto,
    userId: number,
  ): Promise<Booking> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'create',
      'Creating new booking',
      {
        userId,
        eventId: createBookingDto.eventId,
        numberOfTickets: createBookingDto.numberOfTickets,
      },
    );

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      this.loggingService.logDatabaseOperation(
        'SELECT',
        'events',
        'Looking for event',
        {
          eventId: createBookingDto.eventId,
        },
      );

      const event = await queryRunner.manager.findOne(Event, {
        where: { id: createBookingDto.eventId },
        relations: ['vendor', 'vendor.user'],
      });

      if (!event) {
        this.loggingService.logServiceError(
          'BookingsService',
          'create',
          'Event not found',
          undefined,
          {
            eventId: createBookingDto.eventId,
            userId,
          },
        );
        throw new NotFoundException('Event not found');
      }

      this.loggingService.logServiceMethod(
        'BookingsService',
        'create',
        'Event found for booking',
        {
          eventId: event.id,
          eventTitle: event.title,
          vendorName: event.vendor?.vendorName,
        },
      );

      if (event.status !== EventStatus.APPROVED) {
        this.loggingService.logServiceError(
          'BookingsService',
          'create',
          'Event not available for booking',
          undefined,
          {
            eventId: event.id,
            eventStatus: event.status,
            userId,
          },
        );
        throw new BadRequestException('Event is not available for booking');
      }

      if (event.availableTickets < createBookingDto.numberOfTickets) {
        this.loggingService.logServiceError(
          'BookingsService',
          'create',
          'Not enough tickets available',
          undefined,
          {
            eventId: event.id,
            requestedTickets: createBookingDto.numberOfTickets,
            availableTickets: event.availableTickets,
            userId,
          },
        );
        throw new BadRequestException('Not enough tickets available');
      }

      // Calculate expected total amount
      const expectedTotalAmount =
        event.ticketPrice * createBookingDto.numberOfTickets;

      // Validate that the provided total amount matches the calculated amount
      if (Math.abs(createBookingDto.totalAmount - expectedTotalAmount) > 0.01) {
        this.loggingService.logServiceError(
          'BookingsService',
          'create',
          'Total amount mismatch',
          undefined,
          {
            eventId: event.id,
            providedAmount: createBookingDto.totalAmount,
            expectedAmount: expectedTotalAmount,
            userId,
          },
        );
        throw new BadRequestException(
          `Total amount should be $${expectedTotalAmount.toFixed(2)} for ${createBookingDto.numberOfTickets} ticket(s) at $${event.ticketPrice.toFixed(2)} each`,
        );
      }

      this.loggingService.logDatabaseOperation(
        'UPDATE',
        'events',
        'Updating available tickets',
        {
          eventId: event.id,
          oldAvailableTickets: event.availableTickets,
          newAvailableTickets:
            event.availableTickets - createBookingDto.numberOfTickets,
        },
      );

      await queryRunner.manager.update(Event, event.id, {
        availableTickets:
          event.availableTickets - createBookingDto.numberOfTickets,
      });

      const booking = queryRunner.manager.create(Booking, {
        ...createBookingDto,
        userId,
        bookingDate: createBookingDto.bookingDate
          ? new Date(createBookingDto.bookingDate)
          : new Date(),
        status: BookingStatus.CONFIRMED,
        amount: createBookingDto.totalAmount / createBookingDto.numberOfTickets, // Per-ticket amount
      });

      const savedBooking = await queryRunner.manager.save(booking);

      this.loggingService.logServiceMethod(
        'BookingsService',
        'create',
        'Booking created successfully',
        {
          bookingId: savedBooking.id,
          eventId: event.id,
          userId,
        },
      );

      await queryRunner.commitTransaction();

      // Get user for email
      const user = await this.userRepository.findOne({ where: { id: userId } });

      // Send confirmation email
      try {
        if (user) {
          await this.emailService.sendBookingConfirmation(
            savedBooking,
            event,
            user,
          );
          this.loggingService.logServiceMethod(
            'BookingsService',
            'create',
            'Booking confirmation email sent',
            {
              bookingId: savedBooking.id,
              userId,
            },
          );
        }
      } catch (emailError) {
        this.loggingService.logServiceError(
          'BookingsService',
          'create',
          'Failed to send booking confirmation email',
          emailError,
          {
            bookingId: savedBooking.id,
            userId,
          },
        );
      }

      return savedBooking;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.loggingService.logServiceError(
        'BookingsService',
        'create',
        'Booking creation failed',
        error,
        {
          eventId: createBookingDto.eventId,
          userId,
        },
      );
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  @LogMethod()
  async findAll(): Promise<Booking[]> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'findAll',
      'Fetching all bookings',
    );

    const bookings = await this.bookingRepository.find({
      relations: ['event', 'user', 'event.vendor'],
      order: { bookingDate: 'DESC' },
    });

    this.loggingService.logServiceMethod(
      'BookingsService',
      'findAll',
      `Found ${bookings.length} bookings`,
    );

    return bookings;
  }

  @LogMethod({ includeArgs: true })
  async findOne(id: number): Promise<Booking> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'findOne',
      'Fetching booking by ID',
      { bookingId: id },
    );

    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: ['event', 'user', 'event.vendor'],
    });

    if (!booking) {
      this.loggingService.logServiceError(
        'BookingsService',
        'findOne',
        'Booking not found',
        undefined,
        { bookingId: id },
      );
      throw new NotFoundException('Booking not found');
    }

    this.loggingService.logServiceMethod(
      'BookingsService',
      'findOne',
      'Booking found successfully',
      { bookingId: id },
    );

    return booking;
  }

  @LogMethod({ includeArgs: true })
  async findByUser(userId: number): Promise<Booking[]> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'findByUser',
      'Fetching bookings by user',
      { userId },
    );

    const bookings = await this.bookingRepository.find({
      where: { userId },
      relations: ['event', 'event.vendor'],
      order: { bookingDate: 'DESC' },
    });

    this.loggingService.logServiceMethod(
      'BookingsService',
      'findByUser',
      `Found ${bookings.length} bookings for user`,
      { userId },
    );

    return bookings;
  }

  @LogMethod({ includeArgs: true })
  async findByEvent(eventId: number): Promise<Booking[]> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'findByEvent',
      'Fetching bookings by event',
      { eventId },
    );

    const bookings = await this.bookingRepository.find({
      where: { eventId },
      relations: ['user'],
      order: { bookingDate: 'DESC' },
    });

    this.loggingService.logServiceMethod(
      'BookingsService',
      'findByEvent',
      `Found ${bookings.length} bookings for event`,
      { eventId },
    );

    return bookings;
  }

  @LogMethod({ includeArgs: true })
  async findByVendor(vendorId: number): Promise<Booking[]> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'findByVendor',
      'Fetching bookings by vendor',
      { vendorId },
    );

    const bookings = await this.bookingRepository.find({
      where: { event: { vendorId } },
      relations: ['event', 'user'],
      order: { bookingDate: 'DESC' },
    });

    this.loggingService.logServiceMethod(
      'BookingsService',
      'findByVendor',
      `Found ${bookings.length} bookings for vendor`,
      { vendorId },
    );

    return bookings;
  }

  @LogMethod({ includeArgs: true })
  async update(
    id: number,
    updateBookingDto: UpdateBookingDto,
  ): Promise<Booking> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'update',
      'Updating booking',
      { bookingId: id },
    );

    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: ['event'],
    });

    if (!booking) {
      this.loggingService.logServiceError(
        'BookingsService',
        'update',
        'Booking not found',
        undefined,
        { bookingId: id },
      );
      throw new NotFoundException('Booking not found');
    }

    // If updating number of tickets, validate availability
    if (updateBookingDto.numberOfTickets) {
      const ticketDifference =
        updateBookingDto.numberOfTickets - booking.numberOfTickets;

      if (ticketDifference > 0) {
        const event = await this.eventRepository.findOne({
          where: { id: booking.eventId },
        });

        if (!event) {
          this.loggingService.logServiceError(
            'BookingsService',
            'update',
            'Event not found for booking update',
            undefined,
            {
              bookingId: id,
              eventId: booking.eventId,
            },
          );
          throw new NotFoundException('Event not found');
        }

        if (event.availableTickets < ticketDifference) {
          this.loggingService.logServiceError(
            'BookingsService',
            'update',
            'Not enough tickets available for update',
            undefined,
            {
              bookingId: id,
              requestedTickets: ticketDifference,
              availableTickets: event.availableTickets,
            },
          );
          throw new BadRequestException('Not enough tickets available');
        }

        // Update available tickets
        await this.eventRepository.update(event.id, {
          availableTickets: event.availableTickets - ticketDifference,
        });
      }
    }

    Object.assign(booking, updateBookingDto);
    const updatedBooking = await this.bookingRepository.save(booking);

    this.loggingService.logServiceMethod(
      'BookingsService',
      'update',
      'Booking updated successfully',
      { bookingId: id },
    );

    return updatedBooking;
  }

  @LogMethod({ includeArgs: true })
  async remove(id: number): Promise<void> {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'remove',
      'Removing booking',
      { bookingId: id },
    );

    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: ['event'],
    });

    if (!booking) {
      this.loggingService.logServiceError(
        'BookingsService',
        'remove',
        'Booking not found',
        undefined,
        { bookingId: id },
      );
      throw new NotFoundException('Booking not found');
    }

    // Restore available tickets
    await this.eventRepository.update(booking.eventId, {
      availableTickets:
        booking.event.availableTickets + booking.numberOfTickets,
    });

    await this.bookingRepository.remove(booking);

    this.loggingService.logServiceMethod(
      'BookingsService',
      'remove',
      'Booking removed successfully',
      { bookingId: id },
    );
  }

  @LogMethod({ includeArgs: true })
  async getBookingAnalytics(userId: number) {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'getBookingAnalytics',
      'Fetching booking analytics for user',
      { userId },
    );

    const bookings = await this.bookingRepository.find({
      where: { userId },
      relations: ['event'],
    });

    const totalBookings = bookings.length;
    const totalSpent = bookings.reduce(
      (sum, booking) => sum + booking.totalAmount,
      0,
    );
    const averageRating =
      bookings.length > 0
        ? bookings.reduce((sum, booking) => sum + (booking.rating || 0), 0) /
          bookings.length
        : 0;

    const analytics = {
      userId,
      totalBookings,
      totalSpent,
      averageRating: Math.round(averageRating * 100) / 100,
      favoriteCategories: this.getFavoriteCategories(bookings),
    };

    this.loggingService.logServiceMethod(
      'BookingsService',
      'getBookingAnalytics',
      'User booking analytics calculated',
      {
        userId,
        totalBookings,
        totalSpent,
      },
    );

    return analytics;
  }

  @LogMethod()
  async getAdminBookingAnalytics() {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'getAdminBookingAnalytics',
      'Fetching admin booking analytics',
    );

    const bookings = await this.bookingRepository.find({
      relations: ['event', 'user'],
    });

    const totalBookings = bookings.length;
    const totalRevenue = bookings.reduce(
      (sum, booking) => sum + booking.totalAmount,
      0,
    );
    const averageRating =
      bookings.length > 0
        ? bookings.reduce((sum, booking) => sum + (booking.rating || 0), 0) /
          bookings.length
        : 0;

    const analytics = {
      totalBookings,
      totalRevenue,
      averageRating: Math.round(averageRating * 100) / 100,
      bookingsByStatus: this.getBookingsByStatus(bookings),
      topEvents: this.getTopEvents(bookings),
      recentBookings: bookings.slice(0, 10),
    };

    this.loggingService.logServiceMethod(
      'BookingsService',
      'getAdminBookingAnalytics',
      'Admin booking analytics calculated',
      {
        totalBookings,
        totalRevenue,
      },
    );

    return analytics;
  }

  @LogMethod()
  async getAdminRevenueAnalytics() {
    this.loggingService.logServiceMethod(
      'BookingsService',
      'getAdminRevenueAnalytics',
      'Fetching admin revenue analytics',
    );

    const bookings = await this.bookingRepository.find({
      relations: ['event', 'event.vendor'],
    });

    const totalRevenue = bookings.reduce(
      (sum, booking) => sum + booking.totalAmount,
      0,
    );
    const revenueByMonth = this.getRevenueByMonth(bookings);
    const revenueByVendor = this.getRevenueByVendor(bookings);

    const analytics = {
      totalRevenue,
      revenueByMonth,
      revenueByVendor,
      averageBookingValue: totalRevenue / bookings.length || 0,
    };

    this.loggingService.logServiceMethod(
      'BookingsService',
      'getAdminRevenueAnalytics',
      'Admin revenue analytics calculated',
      {
        totalRevenue,
      },
    );

    return analytics;
  }

  private getFavoriteCategories(bookings: Booking[]): string[] {
    const categoryCount: Record<string, number> = {};
    bookings.forEach((booking) => {
      const category = booking.event.category;
      categoryCount[category] = (categoryCount[category] || 0) + 1;
    });

    return Object.entries(categoryCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([category]) => category);
  }

  private getBookingsByStatus(bookings: Booking[]): Record<string, number> {
    const statusCount = {};
    bookings.forEach((booking) => {
      statusCount[booking.status] = (statusCount[booking.status] || 0) + 1;
    });
    return statusCount;
  }

  private getTopEvents(bookings: Booking[]): Array<{
    eventId: number;
    title: string;
    bookings: number;
    revenue: number;
  }> {
    const eventStats: Record<
      number,
      { eventId: number; title: string; bookings: number; revenue: number }
    > = {};
    bookings.forEach((booking) => {
      const eventId = booking.eventId;
      if (!eventStats[eventId]) {
        eventStats[eventId] = {
          eventId,
          title: booking.event.title,
          bookings: 0,
          revenue: 0,
        };
      }
      eventStats[eventId].bookings++;
      eventStats[eventId].revenue += booking.totalAmount;
    });

    return Object.values(eventStats)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);
  }

  private getRevenueByMonth(bookings: Booking[]): Record<string, number> {
    const monthlyRevenue = {};
    bookings.forEach((booking) => {
      const month = booking.bookingDate.toISOString().slice(0, 7); // YYYY-MM
      monthlyRevenue[month] =
        (monthlyRevenue[month] || 0) + booking.totalAmount;
    });
    return monthlyRevenue;
  }

  private getRevenueByVendor(
    bookings: Booking[],
  ): Array<{ vendorId: number; vendorName: string; revenue: number }> {
    const vendorRevenue: Record<
      number,
      { vendorId: number; vendorName: string; revenue: number }
    > = {};
    bookings.forEach((booking) => {
      const vendorId = booking.event.vendor.id;
      if (!vendorRevenue[vendorId]) {
        vendorRevenue[vendorId] = {
          vendorId,
          vendorName: booking.event.vendor.vendorName,
          revenue: 0,
        };
      }
      vendorRevenue[vendorId].revenue += booking.totalAmount;
    });

    return Object.values(vendorRevenue).sort((a, b) => b.revenue - a.revenue);
  }
}
