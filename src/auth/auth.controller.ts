import { Controller, Post, Body, Get, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto } from '../dto/auth.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { UserFromJwt } from '../types/auth.types';
import { LoggingService, LogMethod } from '../logging';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private loggingService: LoggingService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({ status: 201, description: 'User registered successfully' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  @LogMethod({ includeArgs: true, excludeSensitiveFields: ['password'] })
  async register(@Body() registerDto: RegisterDto) {
    this.loggingService.logControllerMethod(
      'AuthController',
      'register',
      'User registration request received',
      {
        email: registerDto.email,
        role: registerDto.role,
      },
    );

    const result = await this.authService.register(registerDto);

    this.loggingService.logControllerMethod(
      'AuthController',
      'register',
      'User registration completed successfully',
      {
        userId: result.user.id,
      },
    );

    return result;
  }

  @Post('login')
  @ApiOperation({ summary: 'Login user' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @LogMethod({ includeArgs: true, excludeSensitiveFields: ['password'] })
  async login(@Body() loginDto: LoginDto) {
    this.loggingService.logControllerMethod(
      'AuthController',
      'login',
      'User login request received',
      {
        email: loginDto.email,
      },
    );

    const result = await this.authService.login(loginDto);

    this.loggingService.logControllerMethod(
      'AuthController',
      'login',
      'User login completed successfully',
      {
        userId: result.user.id,
      },
    );

    return result;
  }

  @Post('logout')
  @ApiOperation({ summary: 'Logout user' })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  @LogMethod()
  async logout() {
    this.loggingService.logControllerMethod(
      'AuthController',
      'logout',
      'User logout request received',
    );

    const result = await this.authService.logout();

    this.loggingService.logControllerMethod(
      'AuthController',
      'logout',
      'User logout completed successfully',
    );

    return result;
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh JWT token' })
  @ApiResponse({ status: 200, description: 'Token refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid token' })
  @LogMethod()
  async refreshToken(@Body() body: { token: string }) {
    this.loggingService.logControllerMethod(
      'AuthController',
      'refreshToken',
      'Token refresh request received',
    );

    const result = await this.authService.refreshToken(body.token);

    this.loggingService.logControllerMethod(
      'AuthController',
      'refreshToken',
      'Token refresh completed successfully',
    );

    return result;
  }
}
