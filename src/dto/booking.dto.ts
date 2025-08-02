import { IsNumber, IsOptional, IsEnum, Min, IsISO8601 } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { BookingStatus } from '../entities/booking.entity';

export class CreateBookingDto {
  @ApiProperty()
  @IsNumber()
  eventId: number;

  @ApiProperty()
  @IsNumber()
  @Min(1)
  numberOfTickets: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  totalAmount: number;

  @ApiProperty({
    required: false,
    description:
      'Booking date (ISO 8601 format). Defaults to current date if not provided.',
  })
  @IsOptional()
  @IsISO8601()
  bookingDate?: string;
}

export class UpdateBookingDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  numberOfTickets?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalAmount?: number;
}
