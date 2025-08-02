import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { UserRole } from '../entities/user.entity';
import { DashboardService } from './dashboard.service';
import { UserFromJwt } from '../types/auth.types';

@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('user')
  @Roles(UserRole.USER)
  getUserDashboard(@CurrentUser() user: UserFromJwt) {
    return this.dashboardService.getUserDashboard(user.sub);
  }

  @Get('vendor')
  @Roles(UserRole.VENDOR)
  getVendorDashboard(@CurrentUser() user: UserFromJwt) {
    return this.dashboardService.getVendorDashboard(user.sub);
  }

  @Get('admin')
  @Roles(UserRole.ADMIN)
  getAdminDashboard(@CurrentUser() user: UserFromJwt) {
    console.log('Admin dashboard accessed by user:', user);
    return this.dashboardService.getAdminDashboard();
  }
}
