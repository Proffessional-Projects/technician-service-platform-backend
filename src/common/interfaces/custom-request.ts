import { Request } from 'express';
import { UserDetail } from 'src/users/entity/user.entity';

export interface ICustomRequest extends Request {
  user: UserDetail;
}
