import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateVendorDto {
  @ApiProperty()
  @IsString()
  vendorName: string;

  @ApiProperty()
  @IsString()
  description: string;
}

export class UpdateVendorDto {
  @ApiProperty({ required: false })
  @IsString()
  vendorName?: string;

  @ApiProperty({ required: false })
  @IsString()
  description?: string;
}
