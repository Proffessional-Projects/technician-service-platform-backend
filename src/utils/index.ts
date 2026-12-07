import * as bcrypt from 'bcrypt';

export const createHashPassword = async (password: string, saltOrRounds = 12) => {
  const hashedPassword = await bcrypt.hash(password, saltOrRounds);
  return hashedPassword;
};
