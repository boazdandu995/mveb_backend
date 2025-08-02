import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { UserRole } from '../entities/user.entity';
import {
  EventsService,
  EventWithUserBooking,
  SearchFilters,
} from './events.service';
import {
  CreateEventDto,
  UpdateEventDto,
  UpdateEventStatusDto,
} from '../dto/event.dto';
import { UserFromJwt } from '../types/auth.types';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all approved events with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated list of approved events' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 20, max: 100)' })
  async findAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.eventsService.findAll({ 
      page: page ? parseInt(page.toString()) : undefined, 
      limit: limit ? parseInt(limit.toString()) : undefined 
    });
  }

  @Get('search')
  @ApiOperation({ summary: 'Search and filter events with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated filtered list of events' })
  @ApiQuery({
    name: 'title',
    required: false,
    description: 'Search by event title',
  })
  @ApiQuery({
    name: 'vendor',
    required: false,
    description: 'Search by vendor name',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'Filter by category',
  })
  @ApiQuery({
    name: 'location',
    required: false,
    description: 'Filter by location',
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Start date for date range filter',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'End date for date range filter',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 20, max: 100)' })
  async searchAndFilter(
    @Query('title') title?: string,
    @Query('vendor') vendor?: string,
    @Query('category') category?: string,
    @Query('location') location?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const filters: SearchFilters = {};

    if (title) filters.title = title;
    if (vendor) filters.vendor = vendor;
    if (category) filters.category = category;
    if (location) filters.location = location;

    if (startDate && endDate) {
      filters.dateRange = {
        start: new Date(startDate),
        end: new Date(endDate),
      };
    }

    return this.eventsService.searchAndFilter(filters, { 
      page: page ? parseInt(page.toString()) : undefined, 
      limit: limit ? parseInt(limit.toString()) : undefined 
    });
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get all available event categories' })
  @ApiResponse({ status: 200, description: 'List of event categories' })
  async getCategories() {
    return this.eventsService.getCategories();
  }

  @Get('user-events')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get events with user booking status' })
  @ApiResponse({
    status: 200,
    description: 'List of events with booking status',
  })
  async findEventsWithUserBookings(
    @CurrentUser() user: UserFromJwt,
  ): Promise<EventWithUserBooking[]> {
    return this.eventsService.findEventsWithUserBookings(user.sub);
  }

  @Get('featured')
  @ApiOperation({ summary: 'Get latest events for home page' })
  @ApiResponse({ status: 200, description: 'List of latest events' })
  async findFeatured() {
    return this.eventsService.findFeatured();
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all events (admin only)' })
  @ApiResponse({ status: 200, description: 'List of all events' })
  async findAllForAdmin() {
    return this.eventsService.findAllForAdmin();
  }

  @Get('vendor')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get vendor events' })
  @ApiResponse({ status: 200, description: 'List of vendor events' })
  async findByVendor(@CurrentUser() user: UserFromJwt) {
    // Get vendor ID from user
    if (!user.vendorId) {
      throw new Error(
        'Vendor ID not found in token. Please refresh your token or contact support if you recently created a vendor profile.',
      );
    }
    return this.eventsService.findByVendor(user.vendorId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get event by ID' })
  @ApiResponse({ status: 200, description: 'Event details' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async findOne(@Param('id') id: string) {
    return this.eventsService.findOne(+id);
  }

  @Get(':id/analytics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get event analytics (vendor only)' })
  @ApiResponse({ status: 200, description: 'Event analytics' })
  async getEventAnalytics(
    @Param('id') id: string,
    @CurrentUser() user: UserFromJwt,
  ) {
    if (!user.vendorId) {
      throw new Error(
        'Vendor ID not found in token. Please refresh your token or contact support if you recently created a vendor profile.',
      );
    }
    return this.eventsService.getEventAnalytics(+id, user.vendorId);
  }

  @Get(':id/user-booking')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get event by ID with user booking status' })
  @ApiResponse({
    status: 200,
    description: 'Event details with booking status',
  })
  async findOneWithUserBooking(
    @Param('id') id: string,
    @CurrentUser() user: UserFromJwt,
  ): Promise<EventWithUserBooking> {
    return this.eventsService.findOneWithUserBooking(+id, user.sub);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new event (vendor only)' })
  @ApiResponse({ status: 201, description: 'Event created successfully' })
  async create(
    @Body() createEventDto: CreateEventDto,
    @CurrentUser() user: UserFromJwt,
  ) {
    // Get vendor ID from user
    if (!user.vendorId) {
      throw new Error(
        'Vendor ID not found in token. Please refresh your token or contact support if you recently created a vendor profile.',
      );
    }
    return this.eventsService.create(createEventDto, user.vendorId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update an event (vendor only)' })
  @ApiResponse({ status: 200, description: 'Event updated successfully' })
  async update(
    @Param('id') id: string,
    @Body() updateEventDto: UpdateEventDto,
    @CurrentUser() user: UserFromJwt,
  ) {
    // Get vendor ID from user
    if (!user.vendorId) {
      throw new Error(
        'Vendor ID not found in token. Please refresh your token or contact support if you recently created a vendor profile.',
      );
    }
    return this.eventsService.update(+id, updateEventDto, user.vendorId);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update event status (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Event status updated successfully',
  })
  updateStatus(
    @Param('id') id: string,
    @Body() updateStatusDto: UpdateEventStatusDto,
  ) {
    return this.eventsService.updateStatus(+id, updateStatusDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete an event (vendor only)' })
  @ApiResponse({ status: 200, description: 'Event deleted successfully' })
  async remove(@Param('id') id: string, @CurrentUser() user: UserFromJwt) {
    // Get vendor ID from user
    if (!user.vendorId) {
      throw new Error(
        'Vendor ID not found in token. Please refresh your token or contact support if you recently created a vendor profile.',
      );
    }
    return this.eventsService.remove(+id, user.vendorId);
  }
}
