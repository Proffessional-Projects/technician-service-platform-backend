import { ApiProperty } from '@nestjs/swagger';
import {
  $Enums,
  Address,
  ConnectedAccount,
  Customer,
  Profile,
  Role,
  ServiceCategory,
  Session,
  TaxInformation,
  Technician,
  User,
} from '@prisma/client';
import { Exclude, Type } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { AUTH_ERRORS } from 'src/constants/errors/auth';

export class UserEntity implements User {
  constructor(partial: Partial<UserEntity>) {
    Object.assign(this, partial);
  }
  @ApiProperty()
  @IsOptional()
  isSuspended: boolean;

  @ApiProperty()
  @IsOptional()
  suspendedAt: Date;

  @ApiProperty()
  @IsOptional()
  suspendedBy: string;

  @ApiProperty()
  @IsOptional()
  suspensionReason: string;

  @ApiProperty()
  @IsOptional()
  isDeleted: boolean;

  @ApiProperty()
  readableId: string;

  @ApiProperty()
  verified: boolean;

  @ApiProperty()
  authProvider: $Enums.Provider;

  @ApiProperty()
  phoneNumber: string;

  @IsEnum(Role, {
    message: AUTH_ERRORS.SIGNUP_ROLE_CONFLICT,
  })
  @ApiProperty({ enum: Role })
  role: Role;

  @ApiProperty()
  id: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  email: string;

  @Exclude()
  password: string;

  @Exclude()
  session: Session;

  @ApiProperty()
  technician?: Technician;

  @ApiProperty()
  customer?: Customer;

  @ApiProperty()
  profile?: Profile;
}

export class ProfileEntity implements Profile {
  constructor(partial: ProfileEntity) {
    Object.assign(this, partial);
  }
  @ApiProperty()
  fullName: string;

  @ApiProperty()
  profileImage: string;

  @ApiProperty()
  id: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  userId: string;
}

export class TechnicianEntity implements Technician {
  constructor(partial: TechnicianEntity) {
    Object.assign(this, partial);
  }
  hourlyRate: number;

  @ApiProperty()
  @IsOptional()
  isDeleted: boolean;

  @ApiProperty()
  skillSet: ServiceCategory[];

  @ApiProperty()
  verifiedByAdmin: boolean;

  @ApiProperty()
  certificatesDocs: { name: string; url: string }[];

  @ApiProperty()
  experienceDocs: { name: string; url: string }[];

  @ApiProperty()
  userId: string;

  @ApiProperty()
  id: string;

  @ApiProperty()
  readableId: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  country: string;

  @ApiProperty()
  state: string;

  @ApiProperty()
  city: string;
}

export class ConnectedAccountEntity implements ConnectedAccount {
  constructor(partial: ConnectedAccountEntity) {
    Object.assign(this, partial);
  }

  @ApiProperty()
  id: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @Exclude()
  userId: string;

  @Exclude()
  email: string;

  @ApiProperty()
  connectedAccountId: string;

  @ApiProperty()
  onBoardingComplete: boolean;
}

export class AddressEntity implements Address {
  constructor(partial: AddressEntity) {
    Object.assign(this, partial);
  }

  @ApiProperty()
  streetAddress: string;

  @ApiProperty()
  apartmentSuite: string;

  @ApiProperty()
  city: string;

  @ApiProperty()
  state: string;

  @ApiProperty()
  zipCode: string;

  @ApiProperty()
  country: string;
}

export class TaxInformationEntity implements TaxInformation {
  constructor(partial: TaxInformationEntity) {
    Object.assign(this, partial);
  }

  @ApiProperty()
  id: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  userId: string;

  @ApiProperty({ required: false })
  @IsOptional()
  taxId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  taxIdType?: string;

  @ApiProperty()
  businessName: string;

  @ApiProperty()
  isExempt: boolean;

  @ApiProperty({ type: AddressEntity })
  @Type(() => AddressEntity)
  address: AddressEntity;
}

export class UserDetail extends UserEntity {
  constructor(partial: Partial<UserDetail>) {
    super(partial);
    Object.assign(this, partial);
  }

  @ApiProperty({ type: () => ProfileEntity })
  @Type(() => ProfileEntity)
  profile?: ProfileEntity;

  @ApiProperty({ type: () => ConnectedAccountEntity })
  @Type(() => ConnectedAccountEntity)
  ConnectedAccount?: ConnectedAccountEntity;

  @ApiProperty({ type: () => TechnicianEntity })
  @Type(() => TechnicianEntity)
  technician?: TechnicianEntity;

  @ApiProperty({ type: () => TaxInformationEntity })
  @Type(() => TaxInformationEntity)
  taxInformation?: TaxInformationEntity;
}

export class TokenEntity {
  constructor(partial: TokenEntity) {
    Object.assign(this, partial);
  }

  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;
}

export class LoginData {
  constructor(partial: Partial<LoginData>) {
    Object.assign(this, partial);
  }

  @ApiProperty({ type: () => UserDetail })
  @Type(() => UserDetail)
  user: UserDetail;

  @ApiProperty({ type: () => TokenEntity })
  @Type(() => TokenEntity)
  token: TokenEntity;
}
