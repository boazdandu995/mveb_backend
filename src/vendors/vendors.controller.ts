import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { UserRole } from '../entities/user.entity';
import { VendorsService } from './vendors.service';
import { CreateVendorDto, UpdateVendorDto } from '../dto/vendor.dto';
import { UserFromJwt } from '../types/auth.types';

@ApiTags('Vendors')
@Controller('vendors')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class VendorsController {
  constructor(
    private readonly vendorsService: VendorsService,
    private readonly jwtService: JwtService,
  ) {}

  @Post()
  @Roles(UserRole.USER)
  @ApiOperation({ summary: 'Create vendor profile' })
  @ApiResponse({
    status: 201,
    description: 'Vendor profile created successfully',
  })
  async create(
    @Body() createVendorDto: CreateVendorDto,
    @CurrentUser() user: UserFromJwt,
  ) {
    const vendor = await this.vendorsService.create(createVendorDto, user.sub);

    // Generate new JWT token with vendorId included
    const payload = {
      email: user.email,
      sub: user.sub,
      role: UserRole.VENDOR, // Update role to VENDOR
      vendorId: vendor.id,
    };
    const newToken = this.jwtService.sign(payload);

    return {
      vendor,
      message: 'Vendor profile created successfully',
      access_token: newToken,
      role: UserRole.VENDOR,
    };
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all vendors (admin only)' })
  @ApiResponse({ status: 200, description: 'List of all vendors' })
  findAll() {
    return this.vendorsService.findAll();
  }

  @Get('my-profile')
  @Roles(UserRole.VENDOR)
  @ApiOperation({ summary: 'Get vendor profile' })
  @ApiResponse({ status: 200, description: 'Vendor profile details' })
  async findMyProfile(@CurrentUser() user: UserFromJwt) {
    return this.vendorsService.findByUserId(user.sub);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get vendor by ID (admin only)' })
  @ApiResponse({ status: 200, description: 'Vendor details' })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  findOne(@Param('id') id: string) {
    return this.vendorsService.findOne(+id);
  }

  @Patch(':id')
  @Roles(UserRole.VENDOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update vendor profile' })
  @ApiResponse({
    status: 200,
    description: 'Vendor profile updated successfully',
  })
  update(@Param('id') id: string, @Body() updateVendorDto: UpdateVendorDto) {
    return this.vendorsService.update(+id, updateVendorDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete vendor (admin only)' })
  @ApiResponse({ status: 200, description: 'Vendor deleted successfully' })
  remove(@Param('id') id: string) {
    return this.vendorsService.remove(+id);
  }
}
