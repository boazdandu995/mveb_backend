export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
  vendorId?: number;
}

export interface UserFromJwt {
  sub: number;
  email: string;
  role: string;
  vendorId?: number;
}

export interface RequestWithHeaders {
  headers: {
    authorization?: string;
  };
}
