import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { Event } from '../entities/event.entity';
import { UpdateUserDto, UpdateUserRoleDto } from '../dto/user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async findAll(): Promise<User[]> {
    return this.userRepository.find({
      select: ['id', 'name', 'email', 'role', 'isActive', 'createdAt'],
    });
  }

  async findOne(id: number): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      select: ['id', 'name', 'email', 'role', 'isActive', 'createdAt'],
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);
    Object.assign(user, updateUserDto);
    return this.userRepository.save(user);
  }

  async updateRole(
    id: number,
    updateRoleDto: UpdateUserRoleDto,
  ): Promise<User> {
    const user = await this.findOne(id);
    user.role = updateRoleDto.role;
    return this.userRepository.save(user);
  }

  async toggleActive(id: number): Promise<User> {
    const user = await this.findOne(id);
    user.isActive = !user.isActive;
    return this.userRepository.save(user);
  }

  async remove(id: number): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['vendor', 'bookings'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Use a transaction to ensure all related records are deleted properly
    await this.userRepository.manager.transaction(
      async (transactionalEntityManager) => {
        // If user is a vendor, handle vendor-related deletions
        if (user.vendor) {
          // First, delete all events associated with this vendor
          const events = await transactionalEntityManager.find(Event, {
            where: { vendorId: user.vendor.id },
            relations: ['bookings'],
          });

          // Delete bookings for all vendor events
          for (const event of events) {
            if (event.bookings && event.bookings.length > 0) {
              await transactionalEntityManager.remove(event.bookings);
            }
          }

          // Delete all vendor events
          if (events.length > 0) {
            await transactionalEntityManager.remove(events);
          }

          // Delete the vendor record
          await transactionalEntityManager.remove(user.vendor);
        }

        // Delete user's own bookings if they exist
        if (user.bookings && user.bookings.length > 0) {
          await transactionalEntityManager.remove(user.bookings);
        }

        // Finally delete the user
        await transactionalEntityManager.remove(user);
      },
    );
  }
}
