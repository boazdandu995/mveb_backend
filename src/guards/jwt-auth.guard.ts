import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UserFromJwt } from '../types/auth.types';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    console.log('🔍 JWT Guard - canActivate called');
    const request = context.switchToHttp().getRequest();
    console.log(
      '🔍 JWT Guard - Authorization header:',
      request.headers.authorization,
    );

    // Add more debugging
    if (!request.headers.authorization) {
      console.log('🔍 JWT Guard - No authorization header');
      return false;
    }

    return super.canActivate(context);
  }

  handleRequest<TUser = UserFromJwt>(err: any, user: TUser): TUser {
    console.log('🔍 JWT Guard - handleRequest called');
    console.log('🔍 JWT Guard - Error:', err);
    console.log('🔍 JWT Guard - User:', user);
    console.log('🔍 JWT Guard - User type:', typeof user);
    console.log('🔍 JWT Guard - User keys:', user ? Object.keys(user) : 'null');

    if (err || !user) {
      console.log('🔍 JWT Guard - Authentication failed, throwing error');
      throw err || new UnauthorizedException('Authentication failed');
    }

    console.log('🔍 JWT Guard - Authentication successful');
    return user;
  }
}
