import { Test, TestingModule } from '@nestjs/testing';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { CreateEventDto, UpdateEventDto } from '../dto/event.dto';
import { UserFromJwt } from '../types/auth.types';
import { LoggingService } from '../logging/logging.service';

describe('EventsController', () => {
  let controller: EventsController;
  let eventsService: EventsService;

  const mockEventsService = {
    findAll: jest.fn(),
    findFeatured: jest.fn(),
    searchAndFilter: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    findEventsWithUserBookings: jest.fn(),
    findOneWithUserBooking: jest.fn(),
    findByVendor: jest.fn(),
    updateStatus: jest.fn(),
    getEventAnalytics: jest.fn(),
    getCategories: jest.fn(),
  };

  const mockUser: UserFromJwt = {
    sub: 1,
    email: 'test@example.com',
    role: 'user',
  };

  const mockVendorUser: UserFromJwt = {
    sub: 1,
    email: 'vendor@example.com',
    role: 'vendor',
    vendorId: 1,
  };

  const mockLoggingService = {
    logControllerMethod: jest.fn(),
    logServiceMethod: jest.fn(),
    logServiceError: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EventsController],
      providers: [
        {
          provide: EventsService,
          useValue: mockEventsService,
        },
        {
          provide: LoggingService,
          useValue: mockLoggingService,
        },
      ],
    }).compile();

    controller = module.get<EventsController>(EventsController);
    eventsService = module.get<EventsService>(EventsService);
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
          status: 'approved',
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
          status: 'approved',
          vendor: { id: 2, vendorName: 'Test Vendor 2' },
        },
      ];

      mockEventsService.findAll.mockResolvedValue(mockEvents);

      const result = await controller.findAll();

      expect(result).toEqual(mockEvents);
      expect(eventsService.findAll).toHaveBeenCalled();
    });
  });

  describe('findFeatured', () => {
    it('should return featured events', async () => {
      const mockEvents = [
        {
          id: 1,
          title: 'Featured Event 1',
          status: 'approved',
          vendor: { id: 1, vendorName: 'Test Vendor' },
        },
      ];

      mockEventsService.findFeatured.mockResolvedValue(mockEvents);

      const result = await controller.findFeatured();

      expect(result).toEqual(mockEvents);
      expect(eventsService.findFeatured).toHaveBeenCalled();
    });
  });

  describe('searchAndFilter', () => {
    it('should return filtered events based on search parameters', async () => {
      const searchParams = {
        title: 'Music',
        category: 'Music',
        location: 'New York',
        startDate: '2024-01-01',
        endDate: '2024-12-31',
      };

      const mockEvents = [
        {
          id: 1,
          title: 'Music Festival',
          category: 'Music',
          location: 'New York',
          status: 'approved',
          vendor: { id: 1, vendorName: 'Music Vendor' },
        },
      ];

      mockEventsService.searchAndFilter.mockResolvedValue(mockEvents);

      const result = await controller.searchAndFilter(
        searchParams.title,
        undefined, // vendor
        searchParams.category,
        searchParams.location,
        searchParams.startDate,
        searchParams.endDate,
        1, // page
        20, // limit
      );

      expect(result).toEqual(mockEvents);
      expect(eventsService.searchAndFilter).toHaveBeenCalledWith({
        title: searchParams.title,
        category: searchParams.category,
        location: searchParams.location,
        dateRange: {
          start: new Date(searchParams.startDate),
          end: new Date(searchParams.endDate),
        },
      }, {
        page: 1,
        limit: 20,
      });
    });

    it('should handle search without date range', async () => {
      const searchParams = {
        title: 'Music',
        category: 'Music',
      };

      const mockEvents = [
        {
          id: 1,
          title: 'Music Festival',
          category: 'Music',
          status: 'approved',
          vendor: { id: 1, vendorName: 'Music Vendor' },
        },
      ];

      mockEventsService.searchAndFilter.mockResolvedValue(mockEvents);

      const result = await controller.searchAndFilter(
        searchParams.title,
        undefined, // vendor
        searchParams.category,
        undefined, // location
        undefined, // startDate
        undefined, // endDate
        undefined, // page
        undefined, // limit
      );

      expect(result).toEqual(mockEvents);
      expect(eventsService.searchAndFilter).toHaveBeenCalledWith({
        title: searchParams.title,
        category: searchParams.category,
      }, {
        page: undefined,
        limit: undefined,
      });
    });
  });

  describe('findOne', () => {
    it('should return a single event by id', async () => {
      const eventId = '1';
      const mockEvent = {
        id: 1,
        title: 'Test Event',
        description: 'Test Description',
        date: new Date(),
        location: 'Test Location',
        category: 'Music',
        ticketPrice: 50,
        availableTickets: 100,
        status: 'approved',
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      mockEventsService.findOne.mockResolvedValue(mockEvent);

      const result = await controller.findOne(eventId);

      expect(result).toEqual(mockEvent);
      expect(eventsService.findOne).toHaveBeenCalledWith(1);
    });
  });

  describe('create', () => {
    it('should create a new event', async () => {
      const createEventDto: CreateEventDto = {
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

      const mockEvent = {
        id: 1,
        ...createEventDto,
        date: new Date(createEventDto.date),
        vendorId: mockVendorUser.sub,
        status: 'pending',
      };

      mockEventsService.create.mockResolvedValue(mockEvent);

      const result = await controller.create(createEventDto, mockVendorUser);

      expect(result).toEqual(mockEvent);
      expect(eventsService.create).toHaveBeenCalledWith(
        createEventDto,
        mockVendorUser.sub,
      );
    });
  });

  describe('update', () => {
    it('should update an existing event', async () => {
      const eventId = '1';
      const updateEventDto: UpdateEventDto = {
        title: 'Updated Event',
        description: 'Updated Description',
        ticketPrice: 100,
      };

      const mockEvent = {
        id: 1,
        ...updateEventDto,
        vendorId: mockVendorUser.sub,
        status: 'approved',
      };

      mockEventsService.update.mockResolvedValue(mockEvent);

      const result = await controller.update(
        eventId,
        updateEventDto,
        mockVendorUser,
      );

      expect(result).toEqual(mockEvent);
      expect(eventsService.update).toHaveBeenCalledWith(
        1,
        updateEventDto,
        mockVendorUser.sub,
      );
    });
  });

  describe('remove', () => {
    it('should remove an event', async () => {
      const eventId = '1';

      mockEventsService.remove.mockResolvedValue(undefined);

      const result = await controller.remove(eventId, mockVendorUser);

      expect(result).toBeUndefined();
      expect(eventsService.remove).toHaveBeenCalledWith(1, mockVendorUser.sub);
    });
  });

  describe('findEventsWithUserBookings', () => {
    it('should return events with user booking status', async () => {
      const mockEvents = [
        {
          id: 1,
          title: 'Event 1',
          status: 'approved',
          vendor: { id: 1, vendorName: 'Vendor 1' },
          userHasBooked: true,
          userBookingId: 1,
        },
        {
          id: 2,
          title: 'Event 2',
          status: 'approved',
          vendor: { id: 2, vendorName: 'Vendor 2' },
          userHasBooked: false,
          userBookingId: null,
        },
      ];

      mockEventsService.findEventsWithUserBookings.mockResolvedValue(
        mockEvents,
      );

      const result = await controller.findEventsWithUserBookings(mockUser);

      expect(result).toEqual(mockEvents);
      expect(eventsService.findEventsWithUserBookings).toHaveBeenCalledWith(
        mockUser.sub,
      );
    });
  });

  describe('findOneWithUserBooking', () => {
    it('should return single event with user booking status', async () => {
      const eventId = '1';
      const mockEvent = {
        id: 1,
        title: 'Test Event',
        status: 'approved',
        vendor: { id: 1, vendorName: 'Test Vendor' },
        userHasBooked: true,
        userBookingId: 1,
      };

      mockEventsService.findOneWithUserBooking.mockResolvedValue(mockEvent);

      const result = await controller.findOneWithUserBooking(eventId, mockUser);

      expect(result).toEqual(mockEvent);
      expect(eventsService.findOneWithUserBooking).toHaveBeenCalledWith(
        1,
        mockUser.sub,
      );
    });
  });

  describe('findByVendor', () => {
    it('should return events for a specific vendor', async () => {
      const mockEvents = [
        {
          id: 1,
          title: 'Vendor Event 1',
          status: 'approved',
          vendor: { id: 1, vendorName: 'Test Vendor' },
        },
        {
          id: 2,
          title: 'Vendor Event 2',
          status: 'pending',
          vendor: { id: 1, vendorName: 'Test Vendor' },
        },
      ];

      mockEventsService.findByVendor.mockResolvedValue(mockEvents);

      const result = await controller.findByVendor(mockVendorUser);

      expect(result).toEqual(mockEvents);
      expect(eventsService.findByVendor).toHaveBeenCalledWith(
        mockVendorUser.sub,
      );
    });
  });

  describe('updateStatus', () => {
    it('should update event status', async () => {
      const eventId = '1';
      const updateStatusDto = {
        status: 'approved' as any,
      };

      const mockEvent = {
        id: 1,
        title: 'Test Event',
        status: 'approved',
        vendor: { id: 1, vendorName: 'Test Vendor' },
      };

      mockEventsService.updateStatus.mockResolvedValue(mockEvent);

      const result = await controller.updateStatus(eventId, updateStatusDto);

      expect(result).toEqual(mockEvent);
      expect(eventsService.updateStatus).toHaveBeenCalledWith(
        1,
        updateStatusDto,
      );
    });
  });

  describe('getEventAnalytics', () => {
    it('should return event analytics for vendor', async () => {
      const eventId = '1';
      const mockAnalytics = {
        event: {
          id: 1,
          title: 'Test Event',
          status: 'approved',
          ticketPrice: 50,
          availableTickets: 100,
          date: new Date(),
        },
        stats: {
          totalBookings: 10,
          totalRevenue: 500,
          totalTickets: 20,
          averageTicketsPerBooking: 2,
          conversionRate: 0.1,
          remainingTickets: 80,
        },
        recentBookings: [],
        bookingTrends: [],
      };

      mockEventsService.getEventAnalytics.mockResolvedValue(mockAnalytics);

      const result = await controller.getEventAnalytics(
        eventId,
        mockVendorUser,
      );

      expect(result).toEqual(mockAnalytics);
      expect(eventsService.getEventAnalytics).toHaveBeenCalledWith(
        1,
        mockVendorUser.sub,
      );
    });
  });

  describe('getCategories', () => {
    it('should return all event categories', async () => {
      const mockCategories = ['Music', 'Technology', 'Sports', 'Business'];

      mockEventsService.getCategories.mockResolvedValue(mockCategories);

      const result = await controller.getCategories();

      expect(result).toEqual(mockCategories);
      expect(eventsService.getCategories).toHaveBeenCalled();
    });
  });
});
