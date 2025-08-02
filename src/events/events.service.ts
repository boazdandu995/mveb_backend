import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Event, EventStatus } from '../entities/event.entity';
import { Booking } from '../entities/booking.entity';
import {
  CreateEventDto,
  UpdateEventDto,
  UpdateEventStatusDto,
} from '../dto/event.dto';
import { LoggingService, LogMethod, LogError } from '../logging';

export interface EventWithUserBooking extends Event {
  userHasBooked: boolean;
  userBookingId: number | null;
}

export interface SearchFilters {
  title?: string;
  vendor?: string;
  dateRange?: { start: Date; end: Date };
  category?: string;
  location?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(Event)
    private eventRepository: Repository<Event>,
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
    private loggingService: LoggingService,
  ) {}

  @LogMethod({ includeArgs: true })
  async create(
    createEventDto: CreateEventDto,
    vendorId: number,
  ): Promise<Event> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'create',
      'Creating new event',
      {
        vendorId,
        eventTitle: createEventDto.title,
      },
    );

    const event = this.eventRepository.create({
      ...createEventDto,
      vendorId,
      date: new Date(createEventDto.date),
    });

    const savedEvent = await this.eventRepository.save(event);

    this.loggingService.logServiceMethod(
      'EventsService',
      'create',
      'Event created successfully',
      {
        eventId: savedEvent.id,
        vendorId,
      },
    );

    return savedEvent;
  }

  @LogMethod()
  async findAll(pagination?: PaginationParams): Promise<PaginatedResult<Event>> {
    const page = pagination?.page || 1;
    const limit = Math.min(pagination?.limit || 20, 100); // Default 20, max 100 per page
    const skip = (page - 1) * limit;

    this.loggingService.logServiceMethod(
      'EventsService',
      'findAll',
      'Fetching approved events with pagination',
      { page, limit, skip },
    );

    const [events, total] = await this.eventRepository.findAndCount({
      relations: ['vendor', 'vendor.user'],
      where: { status: EventStatus.APPROVED },
      order: { date: 'ASC' },
      skip,
      take: limit,
    });

    const totalPages = Math.ceil(total / limit);

    this.loggingService.logServiceMethod(
      'EventsService',
      'findAll',
      `Found ${events.length} approved events (page ${page}/${totalPages})`,
      { total, page, limit, totalPages },
    );

    return {
      data: events,
      total,
      page,
      limit,
      totalPages,
    };
  }

  @LogMethod()
  async findFeatured(): Promise<Event[]> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'findFeatured',
      'Fetching featured events',
    );

    const events = await this.eventRepository.find({
      relations: ['vendor', 'vendor.user'],
      where: {
        status: EventStatus.APPROVED,
      },
      order: { createdAt: 'DESC' },
      take: 6,
    });

    this.loggingService.logServiceMethod(
      'EventsService',
      'findFeatured',
      `Found ${events.length} featured events`,
    );

    return events;
  }

  @LogMethod({ includeArgs: true })
  async searchAndFilter(filters: SearchFilters, pagination?: PaginationParams): Promise<PaginatedResult<Event>> {
    const page = pagination?.page || 1;
    const limit = Math.min(pagination?.limit || 20, 100); // Default 20, max 100 per page
    const skip = (page - 1) * limit;

    this.loggingService.logServiceMethod(
      'EventsService',
      'searchAndFilter',
      'Searching and filtering events with pagination',
      {
        filters: Object.keys(filters).filter(
          (key) => filters[key] !== undefined,
        ),
        page,
        limit,
        skip,
      },
    );

    const queryBuilder = this.eventRepository
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.vendor', 'vendor')
      .leftJoinAndSelect('vendor.user', 'user')
      .where('event.status = :status', { status: EventStatus.APPROVED });

    if (filters.title) {
      queryBuilder.andWhere('event.title ILIKE :title', {
        title: `%${filters.title}%`,
      });
    }

    if (filters.vendor) {
      queryBuilder.andWhere('vendor.vendorName ILIKE :vendor', {
        vendor: `%${filters.vendor}%`,
      });
    }

    if (filters.category) {
      queryBuilder.andWhere('event.category = :category', {
        category: filters.category,
      });
    }

    if (filters.location) {
      queryBuilder.andWhere('event.location ILIKE :location', {
        location: `%${filters.location}%`,
      });
    }

    if (filters.dateRange) {
      queryBuilder.andWhere('event.date BETWEEN :startDate AND :endDate', {
        startDate: filters.dateRange.start,
        endDate: filters.dateRange.end,
      });
    }

    // Add pagination
    queryBuilder.skip(skip).take(limit);

    const [events, total] = await queryBuilder.getManyAndCount();
    const totalPages = Math.ceil(total / limit);

    this.loggingService.logServiceMethod(
      'EventsService',
      'searchAndFilter',
      `Found ${events.length} events matching filters (page ${page}/${totalPages})`,
      { total, page, limit, totalPages },
    );

    return {
      data: events,
      total,
      page,
      limit,
      totalPages,
    };
  }

  @LogMethod()
  async findAllForAdmin(): Promise<Event[]> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'findAllForAdmin',
      'Fetching all events for admin',
    );

    const events = await this.eventRepository.find({
      relations: ['vendor', 'vendor.user'],
      order: { createdAt: 'DESC' },
    });

    this.loggingService.logServiceMethod(
      'EventsService',
      'findAllForAdmin',
      `Found ${events.length} total events`,
    );

    return events;
  }

  @LogMethod({ includeArgs: true })
  async findOne(id: number): Promise<Event> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'findOne',
      'Fetching event by ID',
      { eventId: id },
    );

    const event = await this.eventRepository.findOne({
      where: { id },
      relations: ['vendor', 'vendor.user'],
    });

    if (!event) {
      this.loggingService.logServiceError(
        'EventsService',
        'findOne',
        'Event not found',
        undefined,
        { eventId: id },
      );
      throw new NotFoundException('Event not found');
    }

    this.loggingService.logServiceMethod(
      'EventsService',
      'findOne',
      'Event found successfully',
      { eventId: id },
    );

    return event;
  }

  @LogMethod({ includeArgs: true })
  async findByVendor(vendorId: number): Promise<Event[]> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'findByVendor',
      'Fetching events by vendor',
      { vendorId },
    );

    const events = await this.eventRepository.find({
      where: { vendorId },
      relations: ['vendor', 'vendor.user'],
      order: { createdAt: 'DESC' },
    });

    this.loggingService.logServiceMethod(
      'EventsService',
      'findByVendor',
      `Found ${events.length} events for vendor`,
      { vendorId },
    );

    return events;
  }

  @LogMethod({ includeArgs: true })
  async update(
    id: number,
    updateEventDto: UpdateEventDto,
    vendorId: number,
  ): Promise<Event> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'update',
      'Updating event',
      { eventId: id, vendorId },
    );

    const event = await this.eventRepository.findOne({
      where: { id, vendorId },
    });

    if (!event) {
      this.loggingService.logServiceError(
        'EventsService',
        'update',
        'Event not found or access denied',
        undefined,
        { eventId: id, vendorId },
      );
      throw new NotFoundException('Event not found');
    }

    Object.assign(event, updateEventDto);
    const updatedEvent = await this.eventRepository.save(event);

    this.loggingService.logServiceMethod(
      'EventsService',
      'update',
      'Event updated successfully',
      { eventId: id, vendorId },
    );

    return updatedEvent;
  }

  @LogMethod({ includeArgs: true })
  async updateStatus(
    id: number,
    updateStatusDto: UpdateEventStatusDto,
  ): Promise<Event> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'updateStatus',
      'Updating event status',
      {
        eventId: id,
        newStatus: updateStatusDto.status,
      },
    );

    const event = await this.eventRepository.findOne({
      where: { id },
    });

    if (!event) {
      this.loggingService.logServiceError(
        'EventsService',
        'updateStatus',
        'Event not found',
        undefined,
        { eventId: id },
      );
      throw new NotFoundException('Event not found');
    }

    event.status = updateStatusDto.status;
    const updatedEvent = await this.eventRepository.save(event);

    this.loggingService.logServiceMethod(
      'EventsService',
      'updateStatus',
      'Event status updated successfully',
      {
        eventId: id,
        newStatus: updateStatusDto.status,
      },
    );

    return updatedEvent;
  }

  @LogMethod({ includeArgs: true })
  async remove(id: number, vendorId: number): Promise<void> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'remove',
      'Removing event',
      { eventId: id, vendorId },
    );

    const event = await this.eventRepository.findOne({
      where: { id, vendorId },
    });

    if (!event) {
      this.loggingService.logServiceError(
        'EventsService',
        'remove',
        'Event not found or access denied',
        undefined,
        { eventId: id, vendorId },
      );
      throw new NotFoundException('Event not found');
    }

    await this.eventRepository.remove(event);

    this.loggingService.logServiceMethod(
      'EventsService',
      'remove',
      'Event removed successfully',
      { eventId: id, vendorId },
    );
  }

  @LogMethod({ includeArgs: true })
  async findEventsWithUserBookings(
    userId: number,
  ): Promise<EventWithUserBooking[]> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'findEventsWithUserBookings',
      'Fetching events with user bookings',
      { userId },
    );

    const events = await this.eventRepository.find({
      relations: ['vendor', 'vendor.user'],
      where: { status: EventStatus.APPROVED },
      order: { date: 'ASC' },
    });

    const userBookings = await this.bookingRepository.find({
      where: { userId },
      select: ['eventId'],
    });

    const userBookedEventIds = new Set(
      userBookings.map((booking) => booking.eventId),
    );

    const eventsWithBookings: EventWithUserBooking[] = events.map((event) => ({
      ...event,
      userHasBooked: userBookedEventIds.has(event.id),
      userBookingId: userBookedEventIds.has(event.id)
        ? userBookings.find((booking) => booking.eventId === event.id)?.id ||
          null
        : null,
    }));

    this.loggingService.logServiceMethod(
      'EventsService',
      'findEventsWithUserBookings',
      `Found ${eventsWithBookings.length} events, user has booked ${userBookedEventIds.size}`,
      { userId },
    );

    return eventsWithBookings;
  }

  @LogMethod({ includeArgs: true })
  async findOneWithUserBooking(
    id: number,
    userId: number,
  ): Promise<EventWithUserBooking> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'findOneWithUserBooking',
      'Fetching event with user booking status',
      {
        eventId: id,
        userId,
      },
    );

    const event = await this.eventRepository.findOne({
      where: { id, status: EventStatus.APPROVED },
      relations: ['vendor', 'vendor.user'],
    });

    if (!event) {
      this.loggingService.logServiceError(
        'EventsService',
        'findOneWithUserBooking',
        'Event not found',
        undefined,
        { eventId: id, userId },
      );
      throw new NotFoundException('Event not found');
    }

    const userBooking = await this.bookingRepository.findOne({
      where: { eventId: id, userId },
    });

    const eventWithBooking: EventWithUserBooking = {
      ...event,
      userHasBooked: !!userBooking,
      userBookingId: userBooking?.id || null,
    };

    this.loggingService.logServiceMethod(
      'EventsService',
      'findOneWithUserBooking',
      'Event with booking status found',
      {
        eventId: id,
        userId,
        userHasBooked: !!userBooking,
      },
    );

    return eventWithBooking;
  }

  @LogMethod({ includeArgs: true })
  async getEventAnalytics(id: number, vendorId: number) {
    this.loggingService.logServiceMethod(
      'EventsService',
      'getEventAnalytics',
      'Fetching event analytics',
      { eventId: id, vendorId },
    );

    const event = await this.eventRepository.findOne({
      where: { id, vendorId },
    });

    if (!event) {
      this.loggingService.logServiceError(
        'EventsService',
        'getEventAnalytics',
        'Event not found or access denied',
        undefined,
        { eventId: id, vendorId },
      );
      throw new NotFoundException('Event not found');
    }

    const bookings = await this.bookingRepository.find({
      where: { eventId: id },
    });

    const totalBookings = bookings.length;
    const totalRevenue = bookings.reduce(
      (sum, booking) => sum + booking.amount,
      0,
    );
    const averageRating =
      bookings.length > 0
        ? bookings.reduce((sum, booking) => sum + (booking.rating || 0), 0) /
          bookings.length
        : 0;

    const bookingTrends = await this.calculateEventBookingTrends(id);

    const analytics = {
      eventId: id,
      totalBookings,
      totalRevenue,
      averageRating: Math.round(averageRating * 100) / 100,
      bookingTrends,
    };

    this.loggingService.logServiceMethod(
      'EventsService',
      'getEventAnalytics',
      'Event analytics calculated successfully',
      {
        eventId: id,
        totalBookings,
        totalRevenue,
      },
    );

    return analytics;
  }

  private async calculateEventBookingTrends(eventId: number) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentBookings = await this.bookingRepository.find({
      where: {
        eventId,
        createdAt: Between(thirtyDaysAgo, new Date()),
      },
      order: { createdAt: 'ASC' },
    });

    const dailyBookings = {};
    recentBookings.forEach((booking) => {
      const date = booking.createdAt.toISOString().split('T')[0];
      dailyBookings[date] = (dailyBookings[date] || 0) + 1;
    });

    return dailyBookings;
  }

  @LogMethod()
  async getCategories(): Promise<string[]> {
    this.loggingService.logServiceMethod(
      'EventsService',
      'getCategories',
      'Fetching event categories',
    );

    const categories = await this.eventRepository
      .createQueryBuilder('event')
      .select('DISTINCT event.category', 'category')
      .where('event.status = :status', { status: EventStatus.APPROVED })
      .getRawMany();

    const categoryList = categories.map((cat) => cat.category).filter(Boolean);

    this.loggingService.logServiceMethod(
      'EventsService',
      'getCategories',
      `Found ${categoryList.length} unique categories`,
    );

    return categoryList;
  }
}
