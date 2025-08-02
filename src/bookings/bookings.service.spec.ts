import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BookingsService } from './bookings.service';
import { Booking } from '../entities/booking.entity';
import { Event } from '../entities/event.entity';
import { User } from '../entities/user.entity';
import { Vendor } from '../entities/vendor.entity';
import { EmailService } from '../notifications/email.service';
import { LoggingService } from '../logging/logging.service';

describe('BookingsService', () => {
  let service: BookingsService;
  let bookingRepository: Repository<Booking>;
  let eventRepository: Repository<Event>;

  const mockBookingRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
    remove: jest.fn(),
  };

  const mockEventRepository = {
    findOne: jest.fn(),
    save: jest.fn(),
  };

  const mockUserRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
  };

  const mockVendorRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
  };

  const mockQueryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: {
      save: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockDataSource = {
    createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
  };

  const mockEmailService = {
    sendBookingConfirmation: jest.fn(),
  };

  const mockLoggingService = {
    logServiceMethod: jest.fn(),
    logServiceError: jest.fn(),
    logDatabaseOperation: jest.fn(),
  };

  const mockQueryBuilder = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
    getOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: getRepositoryToken(Booking),
          useValue: mockBookingRepository,
        },
        {
          provide: getRepositoryToken(Event),
          useValue: mockEventRepository,
        },
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
        {
          provide: getRepositoryToken(Vendor),
          useValue: mockVendorRepository,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: LoggingService,
          useValue: mockLoggingService,
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );
    eventRepository = module.get<Repository<Event>>(getRepositoryToken(Event));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new booking successfully', async () => {
      const createBookingDto = {
        eventId: 1,
        numberOfTickets: 2,
        totalAmount: 100,
      };

      const userId = 1;
      const mockEvent = {
        id: 1,
        title: 'Test Event',
        ticketPrice: 50,
        availableTickets: 100,
        status: 'approved',
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      const mockBooking = {
        id: 1,
        userId,
        eventId: createBookingDto.eventId,
        numberOfTickets: createBookingDto.numberOfTickets,
        totalAmount: createBookingDto.totalAmount,
        status: 'confirmed',
        event: mockEvent,
        user: { id: userId, name: 'Test User' },
        bookingDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockQueryRunner.manager.findOne.mockResolvedValue(mockEvent);
      mockQueryRunner.manager.create.mockReturnValue(mockBooking);
      mockQueryRunner.manager.save.mockResolvedValue(mockBooking);

      const result = await service.create(createBookingDto, userId);

      expect(result).toEqual(mockBooking);
      expect(mockQueryRunner.manager.findOne).toHaveBeenCalledWith(Event, {
        where: { id: createBookingDto.eventId },
        relations: ['vendor', 'vendor.user'],
      });
    });

    it('should throw error when event not found', async () => {
      const createBookingDto = {
        eventId: 999,
        numberOfTickets: 2,
        totalAmount: 100,
      };

      const userId = 1;

      mockQueryRunner.manager.findOne.mockResolvedValue(null);

      await expect(service.create(createBookingDto, userId)).rejects.toThrow(
        'Event not found',
      );
    });

    it('should throw error when not enough tickets available', async () => {
      const createBookingDto = {
        eventId: 1,
        numberOfTickets: 5,
        totalAmount: 250,
      };

      const userId = 1;
      const mockEvent = {
        id: 1,
        title: 'Test Event',
        ticketPrice: 50,
        availableTickets: 2, // Less than requested
        status: 'approved',
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      mockQueryRunner.manager.findOne.mockResolvedValue(mockEvent);

      await expect(service.create(createBookingDto, userId)).rejects.toThrow(
        'Not enough tickets available',
      );
    });

    it('should throw error when event is not approved', async () => {
      const createBookingDto = {
        eventId: 1,
        numberOfTickets: 2,
        totalAmount: 100,
      };

      const userId = 1;
      const mockEvent = {
        id: 1,
        title: 'Test Event',
        ticketPrice: 50,
        availableTickets: 100,
        status: 'pending', // Not approved
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      mockQueryRunner.manager.findOne.mockResolvedValue(mockEvent);

      await expect(service.create(createBookingDto, userId)).rejects.toThrow(
        'Event is not available for booking',
      );
    });
  });

  describe('findAll', () => {
    it('should return all bookings', async () => {
      const mockBookings = [
        {
          id: 1,
          userId: 1,
          eventId: 1,
          numberOfTickets: 2,
          totalAmount: 100,
          status: 'confirmed',
          event: { id: 1, title: 'Event 1' },
          bookingDate: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 2,
          userId: 2,
          eventId: 2,
          numberOfTickets: 1,
          totalAmount: 75,
          status: 'confirmed',
          event: { id: 2, title: 'Event 2' },
          bookingDate: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockBookingRepository.find.mockResolvedValue(mockBookings);

      const result = await service.findAll();

      expect(result).toEqual(mockBookings);
      expect(mockBookingRepository.find).toHaveBeenCalledWith({
        relations: ['event', 'user', 'event.vendor'],
        order: { bookingDate: 'DESC' },
      });
    });
  });

  describe('findOne', () => {
    it('should return a single booking by id', async () => {
      const bookingId = 1;
      const mockBooking = {
        id: bookingId,
        userId: 1,
        eventId: 1,
        numberOfTickets: 2,
        totalAmount: 100,
        status: 'confirmed',
        event: { id: 1, title: 'Test Event' },
        bookingDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockBookingRepository.findOne.mockResolvedValue(mockBooking);

      const result = await service.findOne(bookingId);

      expect(result).toEqual(mockBooking);
      expect(mockBookingRepository.findOne).toHaveBeenCalledWith({
        where: { id: bookingId },
        relations: ['event', 'user', 'event.vendor'],
      });
    });

    it('should throw NotFoundException when booking not found', async () => {
      const bookingId = 999;

      mockBookingRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(bookingId)).rejects.toThrow(
        'Booking not found',
      );
    });
  });

  describe('getBookingAnalytics', () => {
    it('should return booking analytics for a user', async () => {
      const userId = 1;
      const mockBookings = [
        {
          id: 1,
          numberOfTickets: 2,
          totalAmount: 100,
          status: 'confirmed',
          createdAt: new Date('2024-01-01'),
          event: { id: 1, title: 'Event 1', category: 'Music' },
        },
        {
          id: 2,
          numberOfTickets: 1,
          totalAmount: 75,
          status: 'confirmed',
          createdAt: new Date('2024-01-02'),
          event: { id: 2, title: 'Event 2', category: 'Technology' },
        },
        {
          id: 3,
          numberOfTickets: 3,
          totalAmount: 150,
          status: 'cancelled',
          createdAt: new Date('2024-01-03'),
          event: { id: 3, title: 'Event 3', category: 'Music' },
        },
      ];

      mockBookingRepository.find.mockResolvedValue(mockBookings);

      const result = await service.getBookingAnalytics(userId);

      expect(result).toEqual({
        userId: 1,
        totalBookings: 3,
        totalSpent: 325, // 100 + 75 + 150
        favoriteCategories: ['Music', 'Technology'],
        averageRating: 0,
      });
    });
  });
});
