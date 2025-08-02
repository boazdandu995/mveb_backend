import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload, UserFromJwt } from '../types/auth.types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private configService: ConfigService) {
    console.log('JWT Strategy - Constructor starting...');

    const jwtSecret = configService.get<string>('JWT_SECRET');

    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set!');
      console.error(
        '   Please ensure your .env file is loaded or JWT_SECRET is set.',
      );
      throw new Error('JWT_SECRET environment variable is required');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
    console.log('WT Strategy - Constructor completed');
    console.log('JWT Strategy - Secret loaded successfully');
  }

  async validate(payload: JwtPayload): Promise<UserFromJwt> {
    console.log('JWT Strategy - Validating payload:', payload);
    console.log('JWT Strategy - Payload type:', typeof payload);
    console.log('JWT Strategy - Payload keys:', Object.keys(payload));

    const user: UserFromJwt = {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      ...(payload.vendorId && { vendorId: payload.vendorId }),
    };

    console.log('🔍 JWT Strategy - Created user object:', user);
    console.log('🔍 JWT Strategy - Returning user:', user);
    return user;
  }
}
