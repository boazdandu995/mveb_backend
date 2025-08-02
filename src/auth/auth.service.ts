import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from '../entities/user.entity';
import { Vendor } from '../entities/vendor.entity';
import { RegisterDto, LoginDto } from '../dto/auth.dto';
import { EmailService } from '../notifications/email.service';
import { LoggingService, LogMethod, LogError } from '../logging';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Vendor)
    private vendorRepository: Repository<Vendor>,
    private jwtService: JwtService,
    private emailService: EmailService,
    private loggingService: LoggingService,
  ) {}

  @LogMethod({ includeArgs: true, excludeSensitiveFields: ['password'] })
  async register(
    registerDto: RegisterDto,
  ): Promise<{ message: string; user: Partial<User>; access_token: string }> {
    this.loggingService.logAuthEvent('register', 'User registration started', {
      email: registerDto.email,
      role: registerDto.role,
    });

    const existingUser = await this.userRepository.findOne({
      where: { email: registerDto.email },
    });
    if (existingUser) {
      this.loggingService.logAuthError(
        'register',
        'Email already exists',
        undefined,
        {
          email: registerDto.email,
        },
      );
      throw new ConflictException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    const user = this.userRepository.create({
      ...registerDto,
      password: hashedPassword,
      role:
        registerDto.role === 'admin'
          ? UserRole.ADMIN
          : registerDto.role === 'vendor'
            ? UserRole.VENDOR
            : UserRole.USER,
    });

    const savedUser = await this.userRepository.save(user);

    // Create vendor record if user is a vendor
    let vendorId: number | undefined;
    if (user.role === UserRole.VENDOR) {
      const vendor = this.vendorRepository.create({
        userId: savedUser.id,
        vendorName: registerDto.name || 'New Vendor',
        description: 'A professional event vendor providing quality services.',
      });
      const savedVendor = await this.vendorRepository.save(vendor);
      vendorId = savedVendor.id;

      this.loggingService.logAuthEvent('register', 'Vendor profile created', {
        userId: savedUser.id,
        vendorId: savedVendor.id,
      });
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, ...userWithoutPassword } = savedUser;

    const payload = {
      email: user.email,
      sub: user.id,
      role: user.role,
      ...(vendorId && { vendorId }),
    };
    const access_token = this.jwtService.sign(payload);

    // Send welcome email immediately after registration
    try {
      await this.emailService.sendWelcomeEmail(savedUser);
      this.loggingService.logAuthEvent(
        'register',
        'Welcome email sent successfully',
        {
          userId: savedUser.id,
        },
      );
    } catch (emailError) {
      this.loggingService.logAuthError(
        'register',
        'Failed to send welcome email',
        emailError,
        {
          userId: savedUser.id,
        },
      );
    }

    this.loggingService.logAuthEvent(
      'register',
      'User registration completed successfully',
      {
        userId: savedUser.id,
        role: user.role,
      },
    );

    return {
      message: 'Registration successful',
      user: userWithoutPassword,
      access_token,
    };
  }

  @LogMethod({ includeArgs: true, excludeSensitiveFields: ['password'] })
  async login(
    loginDto: LoginDto,
  ): Promise<{ access_token: string; user: Partial<User> }> {
    this.loggingService.logAuthEvent('login', 'User login attempt', {
      email: loginDto.email,
    });

    const user = await this.userRepository.findOne({
      where: { email: loginDto.email },
      relations: ['vendor'],
    });
    if (!user) {
      this.loggingService.logAuthError(
        'login',
        'Invalid credentials - user not found',
        undefined,
        {
          email: loginDto.email,
        },
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );
    if (!isPasswordValid) {
      this.loggingService.logAuthError(
        'login',
        'Invalid credentials - wrong password',
        undefined,
        {
          email: loginDto.email,
          userId: user.id,
        },
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.role === UserRole.VENDOR && !user.vendor?.id) {
      this.loggingService.logAuthError(
        'login',
        'Vendor user found but vendor relationship not loaded',
        undefined,
        {
          userId: user.id,
          email: user.email,
          hasVendorRelation: !!user.vendor,
          vendorId: user.vendor?.id,
        },
      );
    }

    const payload = {
      email: user.email,
      sub: user.id,
      role: user.role,
      ...(user.role === UserRole.VENDOR && user.vendor?.id && {
        vendorId: user.vendor.id,
      }),
    };
    
    this.loggingService.logAuthEvent('login', 'JWT payload created', {
      userId: user.id,
      role: user.role,
      hasVendorId: !!payload.vendorId,
    });
    
    const access_token = this.jwtService.sign(payload);

    const { password, ...userWithoutPassword } = user;

    this.loggingService.logAuthEvent('login', 'User login successful', {
      userId: user.id,
      role: user.role,
    });

    return { access_token, user: userWithoutPassword };
  }

  @LogMethod()
  async logout(): Promise<{ message: string }> {
    this.loggingService.logAuthEvent('logout', 'User logout');
    return { message: 'Logout successful' };
  }

  @LogMethod()
  async refreshToken(token: string): Promise<{ access_token: string }> {
    this.loggingService.logAuthEvent('refreshToken', 'Token refresh attempt');

    try {
      const payload = this.jwtService.verify(token);
      const newPayload = {
        email: payload.email,
        sub: payload.sub,
        role: payload.role,
        ...(payload.vendorId && { vendorId: payload.vendorId }),
      };
      const access_token = this.jwtService.sign(newPayload);

      this.loggingService.logAuthEvent(
        'refreshToken',
        'Token refresh successful',
        {
          userId: payload.sub,
        },
      );

      return { access_token };
    } catch (error) {
      this.loggingService.logAuthError(
        'refreshToken',
        'Token refresh failed',
        error,
      );
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  @LogMethod()
  async verifyEmail(
    email: string,
    otp: string,
  ): Promise<{ message: string; user: Partial<User>; access_token: string }> {
    this.loggingService.logAuthEvent(
      'verifyEmail',
      'Email verification attempt',
      {
        email,
      },
    );

    const user = await this.userRepository.findOne({
      where: { email },
    });

    if (!user) {
      this.loggingService.logAuthError(
        'verifyEmail',
        'User not found for email verification',
        undefined,
        {
          email,
        },
      );
      throw new UnauthorizedException('Invalid email or OTP');
    }

    if (user.isEmailVerified) {
      this.loggingService.logAuthEvent(
        'verifyEmail',
        'Email already verified',
        {
          userId: user.id,
        },
      );
      throw new ConflictException('Email already verified');
    }

    // In a real application, you would verify the OTP against a stored value
    // For now, we'll just mark the email as verified
    user.isEmailVerified = true;
    await this.userRepository.save(user);

    const payload = {
      email: user.email,
      sub: user.id,
      role: user.role,
      ...(user.role === UserRole.VENDOR && {
        vendorId: user.vendor?.id,
      }),
    };
    const access_token = this.jwtService.sign(payload);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, ...userWithoutPassword } = user;

    this.loggingService.logAuthEvent(
      'verifyEmail',
      'Email verification successful',
      {
        userId: user.id,
      },
    );

    return {
      message: 'Email verified successfully',
      user: userWithoutPassword,
      access_token,
    };
  }

  @LogMethod()
  async resendVerification(email: string): Promise<{ message: string }> {
    this.loggingService.logAuthEvent(
      'resendVerification',
      'Resend verification email attempt',
      {
        email,
      },
    );

    const user = await this.userRepository.findOne({
      where: { email },
    });

    if (!user) {
      this.loggingService.logAuthError(
        'resendVerification',
        'User not found for resend verification',
        undefined,
        {
          email,
        },
      );
      throw new UnauthorizedException('Invalid email');
    }

    if (user.isEmailVerified) {
      this.loggingService.logAuthEvent(
        'resendVerification',
        'Email already verified',
        {
          userId: user.id,
        },
      );
      throw new ConflictException('Email already verified');
    }

    // In a real application, you would generate and send a new OTP
    // For now, we'll just return a success message
    this.loggingService.logAuthEvent(
      'resendVerification',
      'Verification email resent successfully',
      {
        userId: user.id,
      },
    );

    return { message: 'Verification email sent successfully' };
  }
}
