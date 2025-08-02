import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Between } from 'typeorm';
import { User } from '../entities/user.entity';
import { Event, EventStatus } from '../entities/event.entity';
import { Booking } from '../entities/booking.entity';
import { Vendor } from '../entities/vendor.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Event)
    private eventRepository: Repository<Event>,
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
  ) {}

  async getUserDashboard(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Get bookings count without relations to avoid issues
    const bookingsCount = await this.bookingRepository.count({
      where: { userId },
    });

    // Get recent bookings without relations for now
    const recentBookings = await this.bookingRepository.find({
      where: { userId },
      take: 5,
      order: { createdAt: 'DESC' },
      select: ['id', 'bookingDate', 'numberOfTickets', 'createdAt'],
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      bookings: bookingsCount,
      recentBookings: recentBookings,
    };
  }

  async getVendorDashboard(userId: number) {
    const vendor = await this.vendorRepository.findOne({
      where: { userId },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    // Get all events for this vendor
    const allEvents = await this.eventRepository.find({
      where: { vendorId: vendor.id },
      order: { createdAt: 'DESC' },
    });

    const eventIds = allEvents.map((event) => event.id);

    // Basic event counts
    const eventsCount = allEvents.length;
    const pendingEvents = allEvents.filter(
      (e) => e.status === EventStatus.PENDING,
    ).length;
    const approvedEvents = allEvents.filter(
      (e) => e.status === EventStatus.APPROVED,
    ).length;
    const rejectedEvents = allEvents.filter(
      (e) => e.status === EventStatus.REJECTED,
    ).length;

    // Get all bookings for vendor's events
    const allBookings =
      eventIds.length > 0
        ? await this.bookingRepository.find({
            where: { eventId: In(eventIds) },
            relations: ['event', 'user'],
            order: { createdAt: 'DESC' },
          })
        : [];

    // Calculate total bookings and revenue
    const totalBookings = allBookings.length;
    const totalRevenue = allBookings.reduce(
      (sum, booking) => sum + Number(booking.totalAmount),
      0,
    );

    // Get recent events (last 5)
    const recentEvents = allEvents.slice(0, 5);

    // Get recent bookings (last 10)
    const recentBookings = allBookings.slice(0, 10);

    // Calculate monthly statistics for the last 6 months
    const monthlyStats = await this.calculateMonthlyStats(vendor.id);

    // Get top performing events
    const topEvents = await this.getTopPerformingEvents(vendor.id);

    // Get booking trends
    const bookingTrends = await this.getBookingTrends(vendor.id);

    return {
      vendor: {
        id: vendor.id,
        vendorName: vendor.vendorName,
        description: vendor.description,
      },
      stats: {
        events: eventsCount,
        pendingEvents,
        approvedEvents,
        rejectedEvents,
        totalBookings,
        totalRevenue,
      },
      recentEvents,
      recentBookings,
      monthlyStats,
      topEvents,
      bookingTrends,
    };
  }

  private async calculateMonthlyStats(vendorId: number) {
    const months: Array<{
      month: string;
      events: number;
      bookings: number;
      revenue: number;
    }> = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);

      const monthEvents = await this.eventRepository.count({
        where: {
          vendorId,
          createdAt: Between(monthStart, monthEnd),
        },
      });

      const monthBookings = await this.bookingRepository
        .createQueryBuilder('booking')
        .innerJoin('booking.event', 'event')
        .where('event.vendorId = :vendorId', { vendorId })
        .andWhere('booking.createdAt BETWEEN :start AND :end', {
          start: monthStart,
          end: monthEnd,
        })
        .getCount();

      const monthRevenue = await this.bookingRepository
        .createQueryBuilder('booking')
        .innerJoin('booking.event', 'event')
        .where('event.vendorId = :vendorId', { vendorId })
        .andWhere('booking.createdAt BETWEEN :start AND :end', {
          start: monthStart,
          end: monthEnd,
        })
        .select('SUM(booking.totalAmount)', 'total')
        .getRawOne();

      months.push({
        month: monthStart.toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        }),
        events: monthEvents,
        bookings: monthBookings,
        revenue: Number(monthRevenue?.total || '0'),
      });
    }

    return months;
  }

  private async getTopPerformingEvents(vendorId: number) {
    return await this.eventRepository
      .createQueryBuilder('event')
      .leftJoin('event.bookings', 'booking')
      .where('event.vendorId = :vendorId', { vendorId })
      .select([
        'event.id',
        'event.title',
        'event.ticketPrice',
        'COUNT(booking.id) as bookingCount',
        'SUM(booking.totalAmount) as totalRevenue',
      ])
      .groupBy('event.id')
      .orderBy('bookingCount', 'DESC')
      .limit(5)
      .getRawMany();
  }

  private async getBookingTrends(vendorId: number) {
    const days: Array<{
      date: string;
      bookings: number;
    }> = [];
    const now = new Date();

    for (let i = 29; i >= 0; i--) {
      const dayStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - i,
      );
      const dayEnd = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - i + 1,
      );

      const dayBookings = await this.bookingRepository
        .createQueryBuilder('booking')
        .innerJoin('booking.event', 'event')
        .where('event.vendorId = :vendorId', { vendorId })
        .andWhere('booking.createdAt BETWEEN :start AND :end', {
          start: dayStart,
          end: dayEnd,
        })
        .getCount();

      days.push({
        date: dayStart.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        bookings: dayBookings,
      });
    }

    return days;
  }

  async getAdminDashboard() {
    const totalUsers = await this.userRepository.count();
    const totalVendors = await this.vendorRepository.count();
    const totalEvents = await this.eventRepository.count();
    const totalBookings = await this.bookingRepository.count();

    const pendingEvents = await this.eventRepository.count({
      where: { status: EventStatus.PENDING },
    });
    const approvedEvents = await this.eventRepository.count({
      where: { status: EventStatus.APPROVED },
    });

    const recentUsers = await this.userRepository.find({
      order: { createdAt: 'DESC' },
      take: 5,
      select: ['id', 'name', 'email', 'role', 'createdAt'],
    });

    const recentEvents = await this.eventRepository.find({
      order: { createdAt: 'DESC' },
      take: 5,
      relations: ['vendor'],
    });

    return {
      stats: {
        totalUsers,
        totalVendors,
        totalEvents,
        totalBookings,
        pendingEvents,
        approvedEvents,
      },
      recentUsers,
      recentEvents,
    };
  }
}
