import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventsService, EventWithUserBooking } from './events.service';
import { Event, EventStatus } from '../entities/event.entity';
import { Booking } from '../entities/booking.entity';
import { Vendor } from '../entities/vendor.entity';
import { User } from '../entities/user.entity';
import { LoggingService } from '../logging/logging.service';

describe('EventsService', () => {
  let service: EventsService;
  let eventRepository: Repository<Event>;
  let bookingRepository: Repository<Booking>;

  const mockEventRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
    remove: jest.fn(),
  };

  const mockBookingRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockQueryBuilder = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
    getOne: jest.fn(),
    getManyAndCount: jest.fn(),
    getRawMany: jest.fn(),
  };

  const mockLoggingService = {
    logServiceMethod: jest.fn(),
    logServiceError: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        {
          provide: getRepositoryToken(Event),
          useValue: mockEventRepository,
        },
        {
          provide: getRepositoryToken(Booking),
          useValue: mockBookingRepository,
        },
        {
          provide: LoggingService,
          useValue: mockLoggingService,
        },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
    eventRepository = module.get<Repository<Event>>(getRepositoryToken(Event));
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all approved events', async () => {
      const mockEvents = [
        {
          id: 1,
          title: 'Test Event 1',
          description: 'Test Description 1',
          date: new Date(),
          location: 'Test Location 1',
          category: 'Music',
          ticketPrice: 50,
          availableTickets: 100,
          status: EventStatus.APPROVED,
          vendor: { id: 1, vendorName: 'Test Vendor' },
        },
        {
          id: 2,
          title: 'Test Event 2',
          description: 'Test Description 2',
          date: new Date(),
          location: 'Test Location 2',
          category: 'Technology',
          ticketPrice: 75,
          availableTickets: 50,
          status: EventStatus.APPROVED,
          vendor: { id: 2, vendorName: 'Test Vendor 2' },
        },
      ];

      mockEventRepository.findAndCount.mockResolvedValue([mockEvents, mockEvents.length]);

      const result = await service.findAll();

      expect(result).toEqual({
        data: mockEvents,
        total: mockEvents.length,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
      expect(mockEventRepository.findAndCount).toHaveBeenCalledWith({
        relations: ['vendor', 'vendor.user'],
        where: { status: EventStatus.APPROVED },
        order: { date: 'ASC' },
        skip: 0,
        take: 20,
      });
    });
  });

  describe('findFeatured', () => {
    it('should return latest 6 approved events', async () => {
      const mockEvents = [
        {
          id: 1,
          title: 'Featured Event 1',
          status: EventStatus.APPROVED,
          vendor: { id: 1, vendorName: 'Test Vendor' },
        },
      ];

      mockEventRepository.find.mockResolvedValue(mockEvents);

      const result = await service.findFeatured();

      expect(result).toEqual(mockEvents);
      expect(mockEventRepository.find).toHaveBeenCalledWith({
        relations: ['vendor', 'vendor.user'],
        where: { status: EventStatus.APPROVED },
        order: { createdAt: 'DESC' },
        take: 6,
      });
    });
  });

  describe('searchAndFilter', () => {
    it('should return filtered events based on title', async () => {
      const filters = { title: 'Music' };
      const mockEvents = [
        {
          id: 1,
          title: 'Music Festival',
          status: EventStatus.APPROVED,
          vendor: { id: 1, vendorName: 'Music Vendor' },
        },
      ];

      mockEventRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getManyAndCount.mockResolvedValue([mockEvents, mockEvents.length]);

      const result = await service.searchAndFilter(filters);

      expect(result).toEqual({
        data: mockEvents,
        total: mockEvents.length,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
      expect(mockEventRepository.createQueryBuilder).toHaveBeenCalledWith(
        'event',
      );
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'event.vendor',
        'vendor',
      );
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'vendor.user',
        'user',
      );
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'event.status = :status',
        { status: EventStatus.APPROVED },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'event.title ILIKE :title',
        { title: '%Music%' },
      );
    });

    it('should return filtered events based on category', async () => {
      const filters = { category: 'Technology' };
      const mockEvents = [
        {
          id: 1,
          title: 'Tech Conference',
          category: 'Technology',
          status: EventStatus.APPROVED,
          vendor: { id: 1, vendorName: 'Tech Vendor' },
        },
      ];

      mockEventRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getManyAndCount.mockResolvedValue([mockEvents, mockEvents.length]);

      const result = await service.searchAndFilter(filters);

      expect(result).toEqual({
        data: mockEvents,
        total: mockEvents.length,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'event.category = :category',
        { category: 'Technology' },
      );
    });

    it('should return filtered events based on date range', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      const filters = { dateRange: { start: startDate, end: endDate } };
      const mockEvents = [
        {
          id: 1,
          title: 'Event in Range',
          date: new Date('2024-06-15'),
          status: EventStatus.APPROVED,
          vendor: { id: 1, vendorName: 'Test Vendor' },
        },
      ];

      mockEventRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getManyAndCount.mockResolvedValue([mockEvents, mockEvents.length]);

      const result = await service.searchAndFilter(filters);

      expect(result).toEqual({
        data: mockEvents,
        total: mockEvents.length,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'event.date BETWEEN :startDate AND :endDate',
        {
          startDate,
          endDate,
        },
      );
    });
  });

  describe('findOne', () => {
    it('should return a single event by id', async () => {
      const eventId = 1;
      const mockEvent = {
        id: eventId,
        title: 'Test Event',
        description: 'Test Description',
        date: new Date(),
        location: 'Test Location',
        category: 'Music',
        ticketPrice: 50,
        availableTickets: 100,
        status: EventStatus.APPROVED,
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      mockEventRepository.findOne.mockResolvedValue(mockEvent);

      const result = await service.findOne(eventId);

      expect(result).toEqual(mockEvent);
      expect(mockEventRepository.findOne).toHaveBeenCalledWith({
        where: { id: eventId },
        relations: ['vendor', 'vendor.user'],
      });
    });

    it('should throw NotFoundException when event not found', async () => {
      const eventId = 999;
      mockEventRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(eventId)).rejects.toThrow('Event not found');
    });
  });

  describe('create', () => {
    it('should create a new event', async () => {
      const createEventDto = {
        title: 'New Event',
        description: 'New Event Description',
        date: '2024-12-25T18:00:00Z',
        location: 'New Location',
        category: 'Music',
        ticketPrice: 75,
        availableTickets: 150,
        image: 'image-url',
        featured: true,
      };

      const vendorId = 1;
      const mockEvent = {
        id: 1,
        ...createEventDto,
        date: new Date(createEventDto.date),
        vendorId,
        status: EventStatus.PENDING,
      };

      mockEventRepository.create.mockReturnValue(mockEvent);
      mockEventRepository.save.mockResolvedValue(mockEvent);

      const result = await service.create(createEventDto, vendorId);

      expect(result).toEqual(mockEvent);
      expect(mockEventRepository.create).toHaveBeenCalledWith({
        ...createEventDto,
        vendorId,
        date: new Date(createEventDto.date),
      });
      expect(mockEventRepository.save).toHaveBeenCalledWith(mockEvent);
    });
  });

  describe('update', () => {
    it('should update an existing event', async () => {
      const eventId = 1;
      const vendorId = 1;
      const updateEventDto = {
        title: 'Updated Event',
        description: 'Updated Description',
        ticketPrice: 100,
      };

      const existingEvent = {
        id: eventId,
        vendorId,
        title: 'Original Event',
        description: 'Original Description',
        ticketPrice: 50,
        status: EventStatus.PENDING,
      };

      const updatedEvent = {
        ...existingEvent,
        ...updateEventDto,
      };

      mockEventRepository.findOne.mockResolvedValue(existingEvent);
      mockEventRepository.save.mockResolvedValue(updatedEvent);

      const result = await service.update(eventId, updateEventDto, vendorId);

      expect(result).toEqual(updatedEvent);
      expect(mockEventRepository.findOne).toHaveBeenCalledWith({
        where: { id: eventId, vendorId },
      });
      expect(mockEventRepository.save).toHaveBeenCalledWith(updatedEvent);
    });

    it('should throw NotFoundException when event not found', async () => {
      const eventId = 999;
      const vendorId = 1;
      const updateEventDto = { title: 'Updated Event' };

      mockEventRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update(eventId, updateEventDto, vendorId),
      ).rejects.toThrow('Event not found');
    });

    it('should throw NotFoundException when vendor is not the owner', async () => {
      const eventId = 1;
      const vendorId = 1;
      const updateEventDto = { title: 'Updated Event' };

      // When vendor doesn't own the event, findOne returns null
      mockEventRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update(eventId, updateEventDto, vendorId),
      ).rejects.toThrow('Event not found');
    });
  });

  describe('findEventsWithUserBookings', () => {
    it('should return events with user booking status', async () => {
      const userId = 1;
      const mockEvents = [
        {
          id: 1,
          title: 'Event 1',
          status: EventStatus.APPROVED,
          vendor: { id: 1, vendorName: 'Vendor 1' },
        },
        {
          id: 2,
          title: 'Event 2',
          status: EventStatus.APPROVED,
          vendor: { id: 2, vendorName: 'Vendor 2' },
        },
      ];

      const mockBookings = [{ eventId: 1, userId: 1, id: 1 }];

      mockEventRepository.find.mockResolvedValue(mockEvents);
      mockBookingRepository.find.mockResolvedValue(mockBookings);

      const result = await service.findEventsWithUserBookings(userId);

      expect(result).toEqual([
        {
          ...mockEvents[0],
          userHasBooked: true,
          userBookingId: 1,
        },
        {
          ...mockEvents[1],
          userHasBooked: false,
          userBookingId: null,
        },
      ]);
    });
  });

  describe('findOneWithUserBooking', () => {
    it('should return single event with user booking status', async () => {
      const eventId = 1;
      const userId = 1;
      const mockEvent = {
        id: eventId,
        title: 'Test Event',
        status: EventStatus.APPROVED,
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      const mockBooking = { eventId, userId, id: 1 };

      mockEventRepository.findOne.mockResolvedValue(mockEvent);
      mockBookingRepository.findOne.mockResolvedValue(mockBooking);

      const result = await service.findOneWithUserBooking(eventId, userId);

      expect(result).toEqual({
        ...mockEvent,
        userHasBooked: true,
        userBookingId: 1,
      });
    });

    it('should return event with no booking when user has not booked', async () => {
      const eventId = 1;
      const userId = 1;
      const mockEvent = {
        id: eventId,
        title: 'Test Event',
        status: EventStatus.APPROVED,
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      mockEventRepository.findOne.mockResolvedValue(mockEvent);
      mockBookingRepository.findOne.mockResolvedValue(null);

      const result = await service.findOneWithUserBooking(eventId, userId);

      expect(result).toEqual({
        ...mockEvent,
        userHasBooked: false,
        userBookingId: null,
      });
    });
  });

  describe('getCategories', () => {
    it('should return unique event categories', async () => {
      const mockCategories = [
        { category: 'Music' },
        { category: 'Technology' },
        { category: 'Sports' },
      ];

      mockEventRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getRawMany.mockResolvedValue(mockCategories);

      const result = await service.getCategories();

      expect(result).toEqual(['Music', 'Technology', 'Sports']);
      expect(mockEventRepository.createQueryBuilder).toHaveBeenCalledWith(
        'event',
      );
      expect(mockQueryBuilder.select).toHaveBeenCalledWith(
        'DISTINCT event.category',
        'category',
      );
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'event.status = :status',
        { status: EventStatus.APPROVED },
      );
    });
  });
});
