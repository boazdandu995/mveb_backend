import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { Vendor } from './vendor.entity';
import { Booking } from './booking.entity';

export enum EventStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

@Entity('events')
export class Event {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  vendorId: number;

  @Column()
  title: string;

  @Column('text')
  description: string;

  @Column('timestamp')
  date: Date;

  @Column()
  location: string;

  @Column()
  category: string;

  @Column()
  availableTickets: number;

  @Column({ nullable: true })
  capacity?: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  ticketPrice: number;

  @Column({ nullable: true })
  image: string;

  @Column({ default: false })
  featured: boolean;

  @Column({
    type: 'enum',
    enum: EventStatus,
    default: EventStatus.PENDING,
  })
  status: EventStatus;

  @Column('simple-array', { nullable: true })
  amenities: string[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Vendor, (vendor) => vendor.events)
  @JoinColumn({ name: 'vendorId' })
  vendor: Vendor;

  @OneToMany(() => Booking, (booking) => booking.event)
  bookings: Booking[];
}
